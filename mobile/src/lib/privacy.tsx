import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { api } from "./api";
import { useAuth } from "./auth";
import { formatMoney } from "./format";
import { getItem, setItem } from "./storage";

export const MASK = "••••••";
const PREFIX: Record<string, string> = { IDR: "Rp", USD: "$", EUR: "€" };
const cacheKey = (userId: string) => `flow.hideBalances.${userId}`;

type Ctx = {
  hidden: boolean;
  toggle: () => void;
  /** Ganti formatMoney(): otomatis disensor kalau hidden. */
  money: (amount: number, currency?: string) => string;
  /** Untuk teks angka yang sudah diformat (mis. formatCompact). */
  mask: (text: string) => string;
};

const PrivacyContext = createContext<Ctx | null>(null);

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [hidden, setHidden] = useState(true); // default AMAN
  const [ready, setReady] = useState(false);
  const touched = useRef(false); // user sudah menekan toggle -> abaikan respons server lama

  useEffect(() => {
    touched.current = false;
    setHidden(true);
    setReady(false);
    if (!userId) return;

    let off = false;
    (async () => {
      // 1) cache lokal: cepat, supaya tidak menunggu jaringan
      try {
        const cached = await getItem(cacheKey(userId));
        if (!off && !touched.current && cached !== null) {
          setHidden(cached === "1");
          setReady(true);
        }
      } catch {}

      // 2) server: sumber kebenaran
      try {
        const r = await api<{ hideBalances: boolean }>("/me/preferences");
        if (off || touched.current) return;
        setHidden(r.hideBalances);
        setReady(true);
        setItem(cacheKey(userId), r.hideBalances ? "1" : "0").catch(() => {});
      } catch {
        // gagal + tidak ada cache -> tetap tersensor (aman)
      }
    })();

    return () => {
      off = true;
    };
  }, [userId]);

  const effectiveHidden = hidden || !ready;

  const toggle = useCallback(() => {
    if (!userId) return;
    touched.current = true;
    const next = !effectiveHidden;
    setHidden(next);
    setReady(true);
    setItem(cacheKey(userId), next ? "1" : "0").catch(() => {});
    api("/me/preferences", {
      method: "PATCH",
      body: { hideBalances: next },
    }).catch(() => {});
  }, [effectiveHidden, userId]);

  const value = useMemo<Ctx>(
    () => ({
      hidden: effectiveHidden,
      toggle,
      money: (n, cur = "IDR") =>
        effectiveHidden ? `${PREFIX[cur] ?? cur} ${MASK}` : formatMoney(n, cur),
      mask: (text) => (effectiveHidden ? MASK : text),
    }),
    [effectiveHidden, toggle],
  );

  return (
    <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>
  );
}

export function usePrivacy() {
  const ctx = useContext(PrivacyContext);
  if (!ctx)
    throw new Error("usePrivacy harus dipakai di dalam PrivacyProvider");
  return ctx;
}
