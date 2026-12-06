type GoogleModule = typeof import("@react-native-google-signin/google-signin");

let googleModule: GoogleModule | null = null;

try {
  // require (bukan import) supaya error bisa ditangkap try/catch
  googleModule = require("@react-native-google-signin/google-signin");
} catch {
  // modul native tidak ada di binary (Expo Go / dev build lama)
  googleModule = null;
}

export const isGoogleSigninAvailable = googleModule !== null;
export const GoogleSignin = googleModule?.GoogleSignin ?? null;
export const statusCodes = googleModule?.statusCodes ?? null;

export const isErrorWithCode: (e: unknown) => e is { code: string } =
  (googleModule?.isErrorWithCode ?? (() => false)) as any;
export const isSuccessResponse: (r: any) => boolean =
  googleModule?.isSuccessResponse ?? (() => false);

let configured = false;
export function configureGoogleSignin() {
  if (!GoogleSignin || configured) return;
  GoogleSignin.configure({
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  });
  configured = true;
}
