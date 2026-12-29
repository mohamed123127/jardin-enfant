import "server-only";
import type { Category, DeliveryWilaya, Group, OrderTracking, Page, ProductDetail, ProductListItem } from "./types";

const API_URL = process.env.API_URL ?? "http://localhost:3000";
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body: unknown = null,
  ) {
    super(message);
  }
}

/**
 * Stock changes all the time, so nothing from the API is cached.
 * Every call carries the internal key. With it, the backend trusts `clientIp`
 * and counts its rate limits per visitor instead of against this server.
 */
export async function api<T>(path: string, init?: RequestInit & { clientIp?: string }): Promise<T> {
  const { clientIp, ...rest } = init ?? {};
  const res = await fetch(`${API_URL}${path}`, {
    cache: "no-store",
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(INTERNAL_API_KEY ? { "x-internal-key": INTERNAL_API_KEY } : {}),
      ...(clientIp ? { "x-client-ip": clientIp } : {}),
      ...rest.headers,
    },
  });
  if (!res.ok) {
    throw new ApiError(res.status, `API ${res.status} on ${path}`, await res.json().catch(() => null));
  }
  return res.json() as Promise<T>;
}

/** Without a sort, products come in the order the admin chose. */
export const getProducts = (page = 1, pageSize = 100, sort?: "newest") =>
  api<Page<ProductListItem>>(
    `/products?visible=true&page=${page}&pageSize=${pageSize}${sort ? `&sort=${sort}` : ""}`,
  );

/** The home page groups. A failure only hides those sections. */
export const getGroups = () => api<Group[]>("/groups").catch(() => [] as Group[]);

/** The categories of the filter. A failure only hides that filter. */
export const getCategories = () => api<Category[]>("/categories").catch(() => [] as Category[]);

export async function getProduct(id: number): Promise<ProductDetail | null> {
  try {
    const product = await api<ProductDetail>(`/products/${id}`);
    return product.isVisible ? product : null;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** Whether the coming-soon page may ask for an email. Any failure counts as no, so a form that cannot work is never shown. */
export async function getNotifyOpen(): Promise<boolean> {
  try {
    return (await api<{ open: boolean }>("/notifications/open")).open === true;
  } catch {
    return false;
  }
}

/** Whether orders earn a coupon right now. Any failure counts as off, so the teaser is never promised by mistake. */
export async function getCouponsEarning(): Promise<boolean> {
  try {
    const settings = await api<{ couponsEarning: boolean }>("/settings/public");
    return settings.couponsEarning === true;
  } catch {
    return false;
  }
}

export const getDeliveryWilayas = () => api<DeliveryWilaya[]>("/delivery/wilayas");

export async function getOrderTracking(publicId: string): Promise<OrderTracking | null> {
  try {
    return await api<OrderTracking>(`/orders/track/${publicId}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
