// HP: kirim langsung ke WhatsApp / Instagram Story
export type Target = "whatsapp" | "instagram";

const FB_APP_ID = process.env.EXPO_PUBLIC_FB_APP_ID;

let RNShare: any = null;
try {
  RNShare = require("react-native-share").default; // tidak ada di Expo Go
} catch {}

export const canShareDirect = (t: Target) =>
  !!RNShare && (t === "whatsapp" || !!FB_APP_ID);

export async function shareDirect(t: Target, dataUri: string, message: string) {
  await RNShare.shareSingle(
    t === "whatsapp"
      ? { social: "whatsapp", url: dataUri, message, type: "image/png" }
      : {
          social: "instagramstories",
          appId: FB_APP_ID,
          stickerImage: dataUri,
          backgroundTopColor: "#263B63",
          backgroundBottomColor: "#8FAAE0",
        },
  );
}
