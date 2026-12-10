// Versi web: modul native Google Sign-In tidak dipakai di browser.
// API-nya disamakan dengan versi mobile supaya pemanggilnya tidak perlu diubah.
type GoogleModule = typeof import("@react-native-google-signin/google-signin");

export const isGoogleSigninAvailable = false;
export const GoogleSignin: GoogleModule["GoogleSignin"] | null = null;
export const statusCodes: GoogleModule["statusCodes"] | null = null;

export const isErrorWithCode = ((_e: unknown) => false) as (
  e: unknown,
) => e is { code: string };
export const isSuccessResponse = (_r: any) => false;

export function configureGoogleSignin() {
  // tidak ada yang perlu dikonfigurasi di web
}
