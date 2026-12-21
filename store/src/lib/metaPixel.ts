import { toInternational } from "./phone";

export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

const CURRENCY = "DZD";
const PURCHASES_KEY = "je-purchases-reported";

interface Fbq {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push: Fbq;
  loaded: boolean;
  version: string;
}

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

/**
 * Installs Meta's command queue and initialises the pixel the first time anything needs it, so an
 * event fired before fbevents.js has loaded is queued behind `init` instead of being lost.
 */
function pixel(): Fbq | null {
  if (!META_PIXEL_ID || typeof window === "undefined") return null;
  if (!window.fbq) {
    const fbq = function (...args: unknown[]) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue.push(args);
    } as Fbq;
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];
    window.fbq = window._fbq = fbq;
    fbq("init", META_PIXEL_ID);
  }
  return window.fbq;
}

const track = (event: string, params: Record<string, unknown> = {}, eventID?: string) =>
  pixel()?.("track", event, params, eventID ? { eventID } : undefined);

interface Line {
  id: number;
  price: number;
  quantity: number;
}

const lines = (items: Line[]) => ({
  content_ids: items.map((i) => String(i.id)),
  contents: items.map((i) => ({ id: String(i.id), quantity: i.quantity, item_price: i.price })),
  content_type: "product",
  num_items: items.reduce((n, i) => n + i.quantity, 0),
  currency: CURRENCY,
});

let lastPageViewPath: string | null = null;

/** Once per path: React strict mode and a re-render on the same path never double-count. */
export function pageView(path: string) {
  if (path === lastPageViewPath) return;
  lastPageViewPath = path;
  track("PageView");
}

export const viewContent = (p: { id: number; name: string; price: number }) =>
  track("ViewContent", {
    content_ids: [String(p.id)],
    content_name: p.name,
    content_type: "product",
    value: p.price,
    currency: CURRENCY,
  });

export const addToCart = (p: { id: number; name: string; price: number; quantity: number }) =>
  track("AddToCart", {
    ...lines([p]),
    content_name: p.name,
    value: p.price * p.quantity,
  });

export const initiateCheckout = (items: Line[], total: number) =>
  track("InitiateCheckout", { ...lines(items), value: total });

export interface BuyerData {
  phone: string;
  name: string;
  commune: string;
  wilaya: string;
}

/** Re-runs `init` with the buyer's details; the pixel hashes them itself before sending. */
export function setBuyer(buyer: BuyerData) {
  if (!pixel() || !META_PIXEL_ID) return;
  const [first = "", ...rest] = buyer.name.trim().toLowerCase().split(/\s+/);
  window.fbq?.("init", META_PIXEL_ID, {
    ph: toInternational(buyer.phone),
    fn: first,
    ln: rest.join(" "),
    ct: buyer.commune.trim().toLowerCase(),
    st: buyer.wilaya.trim().toLowerCase(),
    country: "dz",
  });
}

const reportedInMemory = new Set<number>();

function readReported(): number[] {
  try {
    return JSON.parse(localStorage.getItem(PURCHASES_KEY) ?? "[]") as number[];
  } catch {
    return [];
  }
}

export const purchaseReported = (orderId: number) =>
  reportedInMemory.has(orderId) || readReported().includes(orderId);

function rememberPurchase(orderId: number) {
  reportedInMemory.add(orderId);
  try {
    localStorage.setItem(PURCHASES_KEY, JSON.stringify([...readReported(), orderId].slice(-50)));
  } catch {}
}

/** The event id matches the one the backend sends through the Conversions API, so Meta counts the sale once. */
export function purchase(orderId: number, items: Line[], total: number) {
  if (!pixel()) return;
  rememberPurchase(orderId);
  track("Purchase", { ...lines(items), value: total }, `purchase_${orderId}`);
}
