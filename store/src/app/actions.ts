"use server";

import { cookies, headers } from "next/headers";
import { ApiError, api } from "@/lib/api";
import { visitorIp } from "@/lib/client-ip";
import type { Commune, DeliveryType, StopDesk, StockLine } from "@/lib/types";

/** The visitor behind this server action, so the backend limits them and not the whole store. */
async function clientIp() {
  return visitorIp(await headers());
}

export interface StockResult {
  ok: boolean;
  items: StockLine[];
  failed?: boolean;
}

/** Asks the backend whether every cart line is still available in that quantity. */
export async function checkStock(
  items: { variantId: number; quantity: number }[],
): Promise<StockResult> {
  if (items.length === 0) return { ok: true, items: [] };
  try {
    return await api<StockResult>("/stock/check", {
      method: "POST",
      clientIp: await clientIp(),
      body: JSON.stringify({ items }),
    });
  } catch {
    return { ok: false, items: [], failed: true };
  }
}

export interface CartQuote {
  /** What the offer discounts take off the whole cart. */
  savings: number;
  /** The priced lines: a discounted piece is a line of its own, with its full price in `oldPrice`. */
  lines: { variantId: number; unitPrice: number; oldPrice: number | null; quantity: number }[];
}

/** The cart's prices once the offer discounts are in. Null when the backend cannot answer: the cart is then shown at full price. */
export async function quoteCart(items: { variantId: number; quantity: number }[]): Promise<CartQuote | null> {
  if (items.length === 0) return { savings: 0, lines: [] };
  try {
    return await api<CartQuote>("/orders/quote", {
      method: "POST",
      clientIp: await clientIp(),
      body: JSON.stringify({ items }),
    });
  } catch {
    return null;
  }
}

export type GeoResult<T> = { ok: true; data: T[] } | { ok: false };

async function geo<T>(wilayaId: number, resource: "communes" | "stop-desks"): Promise<GeoResult<T>> {
  if (!Number.isInteger(wilayaId) || wilayaId < 1) return { ok: false };
  try {
    const data = await api<T[]>(`/delivery/wilayas/${wilayaId}/${resource}`, { clientIp: await clientIp() });
    return { ok: true, data };
  } catch {
    return { ok: false };
  }
}

export async function getCommunes(wilayaId: number) {
  return geo<Commune>(wilayaId, "communes");
}

export async function getStopDesks(wilayaId: number) {
  return geo<StopDesk>(wilayaId, "stop-desks");
}

export type CouponCheck =
  | { ok: true; value: number }
  | { ok: false; reason: "invalid" | "limit" | "unreachable" };

/** Asks the backend whether a coupon code works now, and for how much. */
export async function checkCoupon(code: string): Promise<CouponCheck> {
  try {
    const result = await api<{ valid: true; value: number } | { valid: false }>("/coupons/check", {
      method: "POST",
      clientIp: await clientIp(),
      body: JSON.stringify({ code }),
    });
    return result.valid ? { ok: true, value: result.value } : { ok: false, reason: "invalid" };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 429) return { ok: false, reason: "limit" };
      if (error.status === 400) return { ok: false, reason: "invalid" };
    }
    return { ok: false, reason: "unreachable" };
  }
}

export interface OrderInput {
  requestId: string;
  customerName: string;
  phone: string;
  wilayaId: number;
  deliveryType: DeliveryType;
  commune: string;
  address: string;
  stopDeskId: string | null;
  note: string;
  couponCode?: string;
  items: { variantId: number; quantity: number }[];
  /** Bot checks: a field hidden from people (bots fill it in), and how long the form was open. */
  bot: { trap: string; elapsedMs: number };
}

/** Nobody fills a delivery form in under this, even with autofill. */
const MIN_FILL_MS = 2500;

export type PlaceOrderResult =
  | { ok: true; publicId: string }
  | { ok: false; reason: "stock" | "server" | "limit" }
  | { ok: false; reason: "invalid"; paths: string[] };

/** Creates the order, forwarding what Meta's Conversions API needs to match the buyer to the ad click. */
export async function placeOrder(input: OrderInput): Promise<PlaceOrderResult> {
  // A bot: answer like a server hiccup and send nothing to the backend.
  if (input.bot.trap !== "" || !(input.bot.elapsedMs >= MIN_FILL_MS)) {
    return { ok: false, reason: "server" };
  }
  const [jar, h] = await Promise.all([cookies(), headers()]);
  const ip = visitorIp(h);
  const tracking = {
    fbp: jar.get("_fbp")?.value,
    fbc: jar.get("_fbc")?.value,
    clientIp: ip,
    userAgent: h.get("user-agent") ?? undefined,
    sourceUrl: h.get("referer") ?? undefined,
  };
  const home = input.deliveryType === "home";
  const body = {
    requestId: input.requestId,
    customerName: input.customerName.trim(),
    phone: input.phone.trim(),
    wilayaId: input.wilayaId,
    deliveryType: input.deliveryType,
    commune: input.commune,
    address: home ? input.address.trim() : undefined,
    stopDeskId: home ? undefined : (input.stopDeskId ?? undefined),
    note: input.note.trim() || undefined,
    couponCode: input.couponCode,
    items: input.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
    tracking,
  };

  try {
    const order = await api<{ publicId: string }>("/orders", {
      method: "POST",
      body: JSON.stringify(body),
      clientIp: ip,
    });
    return { ok: true, publicId: order.publicId };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 409) return { ok: false, reason: "stock" };
      if (error.status === 429) return { ok: false, reason: "limit" };
      if (error.status === 400) return { ok: false, reason: "invalid", paths: errorPaths(error.body) };
    }
    return { ok: false, reason: "server" };
  }
}

function errorPaths(body: unknown): string[] {
  const errors = (body as { errors?: { path?: unknown }[] } | null)?.errors;
  return Array.isArray(errors) ? errors.flatMap((e) => (typeof e.path === "string" ? [e.path] : [])) : [];
}

export type SubscribeResult = "ok" | "invalid" | "closed" | "failed";

/** Puts an email on the list of the event the owner announced. */
export type UnsubscribeResult = "ok" | "invalid" | "failed";

/** The link in our emails. The backend checks the secret token and stops the emails. */
export async function unsubscribeFromNotify(token: string): Promise<UnsubscribeResult> {
  try {
    await api("/notifications/unsubscribe", {
      method: "POST",
      clientIp: await clientIp(),
      body: JSON.stringify({ token }),
    });
    return "ok";
  } catch (error) {
    if (error instanceof ApiError && (error.status === 400 || error.status === 404)) return "invalid";
    return "failed";
  }
}

export async function subscribeToNotify(email: string): Promise<SubscribeResult> {
  try {
    await api("/notifications/subscribe", {
      method: "POST",
      clientIp: await clientIp(),
      body: JSON.stringify({ email }),
    });
    return "ok";
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 400) return "invalid";
      if (error.status === 409) return "closed";
    }
    return "failed";
  }
}
