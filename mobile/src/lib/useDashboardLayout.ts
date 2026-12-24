import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { useAuth } from "./auth";

export type BlockId =
  | "wallets"
  | "recent"
  | "budgets"
  | "insight"
  | "calendar"
  | "quest"
  | "impulse"
  | "ai";
export type ToggleId = BlockId | "spaces";
type Layout = { order: BlockId[]; hidden: ToggleId[] };

const DEFAULT: Layout = {
  order: [
    "wallets",
    "recent",
    "budgets",
    "insight",
    "calendar",
    "quest",
    "impulse",
    "ai",
  ],
  hidden: ["spaces", "calendar", "quest", "impulse", "ai"],
};

// Blok baru di versi app berikutnya tetap masuk ke urutan
const normalize = (l: Layout): Layout => ({
  order: [
    ...l.order.filter((id) => DEFAULT.order.includes(id)),
    ...DEFAULT.order.filter((id) => !l.order.includes(id)),
  ],
  hidden: l.hidden,
});

export function useDashboardLayout() {
  const { user } = useAuth();
  const key = `dashboardLayout:${user?.id}`;
  const [state, setState] = useState(DEFAULT);
  const [ready, setReady] = useState(false);
  const edits = useRef(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const cache = (layout: Layout, dirty: boolean) =>
    AsyncStorage.setItem(key, JSON.stringify({ layout, dirty })).catch(
      () => {},
    );

  // Dikirim berurutan supaya perubahan lama tidak menimpa yang baru
  const push = (layout: Layout) => {
    const version = edits.current;
    queue.current = queue.current
      .then(() => api("/me/dashboard-layout", { method: "PUT", body: layout }))
      .then(() => {
        if (version === edits.current) return cache(layout, false);
      })
      .catch(() => {}); // tetap dirty, dicoba lagi saat app dibuka
  };

  useEffect(() => {
    let off = false;
    setReady(false);
    setState(DEFAULT);
    (async () => {
      const raw = await AsyncStorage.getItem(key).catch(() => null);
      const saved: { layout: Layout; dirty: boolean } | null = raw
        ? JSON.parse(raw)
        : null;
      if (off) return;
      if (saved) {
        setState(normalize(saved.layout));
        setReady(true);
        if (saved.dirty) return push(saved.layout);
      }
      const version = edits.current;
      try {
        const { layout } = await api<{ layout: Layout | null }>(
          "/me/dashboard-layout",
        );
        if (!off && layout && version === edits.current) {
          setState(normalize(layout));
          cache(layout, false);
        }
      } catch {}
      if (!off) setReady(true);
    })();
    return () => {
      off = true;
    };
  }, [key]);

  const save = (next: Layout) => {
    edits.current += 1;
    setState(next);
    cache(next, true);
    push(next);
  };
  const isOn = (id: ToggleId) => !state.hidden.includes(id);

  return {
    ready,
    order: state.order,
    visible: state.order.filter(isOn),
    isOn,
    toggle: (id: ToggleId) =>
      save({
        ...state,
        hidden: isOn(id)
          ? [...state.hidden, id]
          : state.hidden.filter((x) => x !== id),
      }),
    move: (id: BlockId, step: -1 | 1) => {
      const order = [...state.order];
      const i = order.indexOf(id);
      const j = i + step;
      if (j < 0 || j >= order.length) return;
      [order[i], order[j]] = [order[j], order[i]];
      save({ ...state, order });
    },
    reset: () => save(DEFAULT),
  };
}
