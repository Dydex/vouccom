import Storage from "expo-sqlite/kv-store";
import { useSyncExternalStore } from "react";

/** Most vouchers of one listing in a single order. */
export const MAX_QUANTITY = 100;
/** Most listings the API takes in one checkout. */
export const MAX_CART_LINES = 20;

const KEY = "vouccom.cart";

export type CartLine = {
  listingId: string;
  /** What the listing looked like when added; the cart screen refreshes it. */
  title: string;
  image?: string;
  /** Price of one voucher, in naira. */
  unitPrice: number;
  quantity: number;
};

function read(): CartLine[] {
  try {
    const saved = Storage.getItemSync(KEY);
    return saved ? (JSON.parse(saved) as CartLine[]) : [];
  } catch {
    return [];
  }
}

let lines = read();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function save(next: CartLine[]) {
  lines = next;
  try {
    Storage.setItemSync(KEY, JSON.stringify(next));
  } catch {
    // Still in memory until the app restarts.
  }
  listeners.forEach((listener) => listener());
}

const clamp = (n: number) => Math.min(MAX_QUANTITY, Math.max(1, n));

/**
 * Adds vouchers, merging with the listing's line if it's already in the cart.
 * Returns false when the cart already holds the most listings a checkout takes.
 */
export function addToCart(line: CartLine): boolean {
  const existing = lines.find((l) => l.listingId === line.listingId);
  if (!existing && lines.length >= MAX_CART_LINES) return false;
  save(
    existing
      ? lines.map((l) =>
          l === existing
            ? { ...line, quantity: clamp(l.quantity + line.quantity) }
            : l,
        )
      : [...lines, { ...line, quantity: clamp(line.quantity) }],
  );
  return true;
}

export function setCartQuantity(listingId: string, quantity: number) {
  save(
    lines.map((l) =>
      l.listingId === listingId ? { ...l, quantity: clamp(quantity) } : l,
    ),
  );
}

export function removeFromCart(listingIds: string[]) {
  save(lines.filter((l) => !listingIds.includes(l.listingId)));
}

export function clearCart() {
  save([]);
}

/** The cart's lines, shared by every screen and kept between launches. */
export function useCart() {
  return useSyncExternalStore(subscribe, () => lines);
}
