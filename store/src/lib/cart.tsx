"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { Size } from "./types";

export interface CartItem {
  variantId: number;
  productId: number;
  name: string;
  imagePath: string | null;
  colorNameFr: string;
  colorNameAr: string;
  size: Pick<Size, "name" | "maxName" | "unitName">;
  price: number;
  oldPrice: number | null;
  quantity: number;
  /** Stock when the item was added. The backend is checked again at checkout. */
  maxStock: number;
}

const KEY = "je-cart";
const EMPTY: CartItem[] = [];
const listeners = new Set<() => void>();
let cache: { raw: string | null; items: CartItem[] } = { raw: null, items: EMPTY };

function snapshot(): CartItem[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {}
  if (raw === cache.raw) return cache.items;
  let items = EMPTY;
  try {
    if (raw) {
      // Carts saved before sizes became ranges have no maxName: a single age.
      items = (JSON.parse(raw) as CartItem[]).map((i) =>
        i.size.maxName == null ? { ...i, size: { ...i.size, maxName: i.size.name } } : i,
      );
    }
  } catch {}
  cache = { raw, items };
  return items;
}

function write(items: CartItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {}
  listeners.forEach((cb) => cb());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};

interface CartValue {
  items: CartItem[];
  count: number;
  subtotal: number;
  quantityOf: (variantId: number) => number;
  add: (item: Omit<CartItem, "quantity">, quantity: number) => void;
  setQuantity: (variantId: number, quantity: number) => void;
  remove: (variantId: number) => void;
  clear: () => void;
}

const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(subscribe, snapshot, () => EMPTY);

  const add = useCallback<CartValue["add"]>((item, quantity) => {
    const current = snapshot();
    const existing = current.find((i) => i.variantId === item.variantId);
    write(
      existing
        ? current.map((i) =>
            i.variantId === item.variantId
              ? { ...item, quantity: Math.min(i.quantity + quantity, item.maxStock) }
              : i,
          )
        : [...current, { ...item, quantity: Math.min(quantity, item.maxStock) }],
    );
  }, []);

  const setQuantity = useCallback((variantId: number, quantity: number) => {
    write(
      snapshot().map((i) =>
        i.variantId === variantId
          ? { ...i, quantity: Math.max(1, Math.min(quantity, i.maxStock)) }
          : i,
      ),
    );
  }, []);

  const remove = useCallback((variantId: number) => {
    write(snapshot().filter((i) => i.variantId !== variantId));
  }, []);

  const clear = useCallback(() => write([]), []);

  const value = useMemo<CartValue>(
    () => ({
      items,
      count: items.reduce((n, i) => n + i.quantity, 0),
      subtotal: items.reduce((n, i) => n + i.price * i.quantity, 0),
      quantityOf: (id) => items.find((i) => i.variantId === id)?.quantity ?? 0,
      add,
      setQuantity,
      remove,
      clear,
    }),
    [items, add, setQuantity, remove, clear],
  );

  return <CartContext value={value}>{children}</CartContext>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
