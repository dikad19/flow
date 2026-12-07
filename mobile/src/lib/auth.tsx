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
import { unregisterPushToken } from "./push";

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
  /**
   * Membuat akun lalu mengirim kode verifikasi ke email.
   * TIDAK login: lanjutkan dengan verifyEmail().
   */
  register: (input: RegisterInput) => Promise<void>;
  /** Cocokkan kode 6 digit dari email; kalau benar, langsung login */
  verifyEmail: (email: string, code: string) => Promise<void>;
  /** Kirim ulang kode verifikasi */
  resendVerification: (email: string) => Promise<void>;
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

  // Login/verifikasi berhasil: password baru saja diketik -> tidak perlu PIN lagi.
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

  // Register hanya membuat akun + mengirim kode. Sesi baru dibuat di verifyEmail.
  const register = useCallback(async (input: RegisterInput) => {
    await api("/auth/register", {
      method: "POST",
      body: input,
      auth: false,
    });
  }, []);

  const verifyEmail = useCallback(
    async (email: string, code: string) => {
      const res = await api<AuthResponse>("/auth/verify-email", {
        method: "POST",
        body: { email, code },
        auth: false,
      });
      await startSession(res);
    },
    [startSession],
  );

  const resendVerification = useCallback(async (email: string) => {
    await api("/auth/resend-verification", {
      method: "POST",
      body: { email },
      auth: false,
    });
  }, []);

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
    // lepas token push perangkat ini selagi masih login, supaya notifikasi
    // akun ini tidak lagi masuk ke HP ini setelah keluar
    await unregisterPushToken().catch(() => {});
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
      verifyEmail,
      resendVerification,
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
      verifyEmail,
      resendVerification,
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
