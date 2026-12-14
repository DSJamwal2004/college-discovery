"use client";

import { SessionProvider } from "next-auth/react";
import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";

export interface TrayItem {
  id: string;
  slug: string;
  name: string;
}

interface CompareTray {
  items: TrayItem[];
  has: (id: string) => boolean;
  toggle: (item: TrayItem) => void;
  remove: (id: string) => void;
  clear: () => void;
  full: boolean;
}

const KEY = "admitiq.compare.v1";
export const COMPARE_MAX = 4;
const Ctx = createContext<CompareTray | null>(null);

// localStorage-backed store (also syncs across tabs through the "storage" event)
const EVENT = "admitiq:compare";
const EMPTY: TrayItem[] = [];
let cache: { raw: string | null; items: TrayItem[] } = { raw: null, items: EMPTY };

function read(): TrayItem[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cache.raw) return cache.items;
  let items = EMPTY;
  try {
    const parsed = JSON.parse(raw ?? "[]");
    if (Array.isArray(parsed)) items = parsed.filter((x) => x && typeof x.id === "string").slice(0, COMPARE_MAX);
  } catch {
    /* ignore corrupt storage */
  }
  cache = { raw, items };
  return items;
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

function CompareProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(subscribe, read, () => EMPTY);
  const persist = useCallback((next: TrayItem[]) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable */
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  const value = useMemo<CompareTray>(
    () => ({
      items,
      has: (id) => items.some((i) => i.id === id),
      toggle: (item) => {
        if (items.some((i) => i.id === item.id)) persist(items.filter((i) => i.id !== item.id));
        else if (items.length < COMPARE_MAX) persist([...items, item]);
      },
      remove: (id) => persist(items.filter((i) => i.id !== id)),
      clear: () => persist([]),
      full: items.length >= COMPARE_MAX,
    }),
    [items, persist],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCompare() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCompare outside provider");
  return v;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <CompareProvider>{children}</CompareProvider>
    </SessionProvider>
  );
}
