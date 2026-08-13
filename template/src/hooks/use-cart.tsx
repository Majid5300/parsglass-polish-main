import { useCallback, useSyncExternalStore } from "react";

/**
 * Cart store — a tiny external store persisted to localStorage.
 *
 * Deliberately not React context: the header badge, the drawer and the cart
 * page all subscribe independently, and `useSyncExternalStore` keeps them in
 * sync (including across browser tabs) without a provider wrapping the tree.
 *
 * Only ids and quantities are trusted at checkout — prices here are for
 * display, and the server recomputes every total from the database.
 */

const STORAGE_KEY = "shop_cart_v1";

export type CartLine = {
  productId: string;
  variantId: string | null;
  slug: string;
  name: string;
  variantName: string;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  minOrder: number;
  maxStock: number;
};

type CartState = { lines: CartLine[] };

let state: CartState = { lines: [] };
let hydrated = false;
const listeners = new Set<() => void>();

function read(): CartState {
  if (typeof window === "undefined") return { lines: [] };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { lines: [] };
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.lines)) return { lines: [] };
    return { lines: parsed.lines as CartLine[] };
  } catch {
    return { lines: [] };
  }
}

function commit(next: CartState) {
  state = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* quota or private mode — cart stays in memory for this session */
    }
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  // First subscriber hydrates from storage. Doing this lazily rather than at
  // module scope keeps the prerendered server snapshot empty and stable, so
  // React doesn't hydrate-mismatch on the cart badge.
  if (!hydrated) {
    hydrated = true;
    state = read();
  }
  listeners.add(listener);

  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      state = read();
      listeners.forEach((l) => l());
    }
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);

  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

const EMPTY: CartState = { lines: [] };
const getSnapshot = () => state;
const getServerSnapshot = () => EMPTY;

function sameLine(a: CartLine, productId: string, variantId: string | null) {
  return a.productId === productId && (a.variantId ?? null) === (variantId ?? null);
}

function clampQty(line: CartLine, quantity: number): number {
  const min = Math.max(1, line.minOrder);
  const max = line.maxStock > 0 ? line.maxStock : min;
  return Math.min(Math.max(quantity, min), Math.max(max, min));
}

export const cartStore = {
  add(line: Omit<CartLine, "quantity">, quantity = line.minOrder || 1) {
    const existing = state.lines.find((l) => sameLine(l, line.productId, line.variantId));
    if (existing) {
      const merged = { ...existing, ...line };
      const next = state.lines.map((l) =>
        sameLine(l, line.productId, line.variantId)
          ? { ...merged, quantity: clampQty(merged, existing.quantity + quantity) }
          : l,
      );
      commit({ lines: next });
      return;
    }
    const fresh = { ...line, quantity: 1 } as CartLine;
    commit({ lines: [...state.lines, { ...fresh, quantity: clampQty(fresh, quantity) }] });
  },

  setQuantity(productId: string, variantId: string | null, quantity: number) {
    const next = state.lines.map((l) =>
      sameLine(l, productId, variantId) ? { ...l, quantity: clampQty(l, quantity) } : l,
    );
    commit({ lines: next });
  },

  remove(productId: string, variantId: string | null) {
    commit({ lines: state.lines.filter((l) => !sameLine(l, productId, variantId)) });
  },

  clear() {
    commit({ lines: [] });
  },
};

export function useCart() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const lines = snapshot.lines;

  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  const itemCount = lines.reduce((sum, l) => sum + l.quantity, 0);

  const isInCart = useCallback(
    (productId: string, variantId: string | null = null) =>
      lines.some((l) => sameLine(l, productId, variantId)),
    [lines],
  );

  return {
    lines,
    subtotal,
    itemCount,
    isEmpty: lines.length === 0,
    isInCart,
    add: cartStore.add,
    setQuantity: cartStore.setQuantity,
    remove: cartStore.remove,
    clear: cartStore.clear,
  };
}
