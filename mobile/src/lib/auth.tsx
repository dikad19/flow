import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AppState } from "react-native";

import {
  api,
  clearTokens,
  getRefreshToken,
  loadTokens,
  saveTokens,
  setSessionExpiredHandler,
  Tokens,
} from "./api";
import { claimDeviceFor, hasLocalPin } from "../components/AppLock";
import { GoogleSignin, configureGoogleSignin } from "./google-signin";

export type Gender = "MALE" | "FEMALE";
export type User = {
  id: string;
  email: string;
  username: string;
  name: string | null;
  gender: Gender | null;
  avatarUrl?: string | null;
  avatarKey?: string | null;
  hasPin: boolean;
  onboardingDone: boolean;
};

type AuthResponse = Tokens & {
  user: Pick<User, "id" | "email" | "username" | "name">;
};

type RegisterInput = {
  name: string;
  email: string;
  password: string;
};

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  loginWithGoogle: (idToken: string) => Promise<void>;
  /** true = layar kunci (PIN/biometrik) sedang tampil menutupi app */
  locked: boolean;
  unlock: () => void;
  /** ambil ulang /auth/me (dipanggil setelah avatar/PIN berubah) */
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
};

const LOCK_AFTER_MS = 30_000; // terkunci jika di background > 30 detik

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);

  // Setup Google Sign-In sekali saja. Aman di Expo Go: kalau modul native
  // tidak ada, fungsi ini tidak melakukan apa-apa.
  useEffect(() => {
    configureGoogleSignin();
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await api<User>("/auth/me");
    setUser(me);
  }, []);

  // Cold start: pulihkan sesi, lalu kunci kalau PIN lokal ada
  useEffect(() => {
    let cancelled = false;

    setSessionExpiredHandler(() => {
      // sesi habis -> kembali ke login. PIN lokal dipertahankan supaya login ulang
      // dengan akun yang sama tidak diminta verifikasi PIN lagi.
      setLocked(false);
      setUser(null);
    });

    (async () => {
      try {
        await loadTokens();
        const me = await api<User>("/auth/me");
        const needLock = await hasLocalPin();
        if (!cancelled) {
          setUser(me);
          setLocked(needLock);
        }
      } catch {
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      setSessionExpiredHandler(null);
    };
  }, []);

  // Kunci otomatis kalau app di background > 30 detik
  useEffect(() => {
    if (!user) return;
    let bgAt: number | null = null;

    const sub = AppState.addEventListener("change", async (state) => {
      if (state === "background") bgAt = Date.now();
      if (state === "active") {
        if (bgAt && Date.now() - bgAt > LOCK_AFTER_MS && (await hasLocalPin()))
          setLocked(true);
        bgAt = null;
      }
    });
    return () => sub.remove();
  }, [user]);

  // Login/register berhasil: password baru saja diketik -> tidak perlu PIN lagi.
  // PIN lokal hanya dihapus kalau yang login adalah akun lain di HP ini.
  const startSession = useCallback(async (res: AuthResponse) => {
    await saveTokens(res);
    await claimDeviceFor(res.user.id);
    try {
      setUser(await api<User>("/auth/me"));
    } catch {
      setUser({
        ...res.user,
        avatarKey: null,
        gender: null,
        hasPin: false,
        onboardingDone: false,
      });
    }
    setLocked(false);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api<AuthResponse>("/auth/login", {
        method: "POST",
        body: { email, password },
        auth: false,
      });
      await startSession(res);
    },
    [startSession],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const res = await api<AuthResponse>("/auth/register", {
        method: "POST",
        body: input,
        auth: false,
      });
      await startSession(res);
    },
    [startSession],
  );

  const loginWithGoogle = useCallback(
    async (idToken: string) => {
      const res = await api<AuthResponse>("/auth/google", {
        method: "POST",
        body: { idToken },
        auth: false,
      });
      await startSession(res);
    },
    [startSession],
  );

  const logout = useCallback(async () => {
    const refreshToken = await getRefreshToken();
    if (refreshToken) {
      try {
        await api("/auth/logout", {
          method: "POST",
          body: { refreshToken },
          auth: false,
        });
      } catch {}
    }
    try {
      await GoogleSignin?.signOut();
    } catch {}
    await clearTokens();
    // PIN lokal sengaja tidak dihapus (lihat startSession / claimDeviceFor)
    setLocked(false);
    setUser(null);
  }, []);

  const unlock = useCallback(() => setLocked(false), []);

  const value = useMemo(
    () => ({
      user,
      loading,
      locked,
      unlock,
      refreshUser,
      login,
      loginWithGoogle,
      register,
      logout,
    }),
    [
      user,
      loading,
      locked,
      unlock,
      refreshUser,
      login,
      loginWithGoogle,
      register,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider");
  return ctx;
}
