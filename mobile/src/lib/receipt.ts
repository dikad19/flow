import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { api } from "./api";

export type ScannedReceipt = {
  type: "EXPENSE" | "INCOME" | "TRANSFER" | null;
  merchant: string | null;
  date: string | null; // YYYY-MM-DD
  total: number | null;
  category: string | null;
  walletIndex: number | null; // indeks di array wallets yang dikirim
  paymentMethod: { name: string; type: string } | null;
};

type WalletInfo = {
  name: string;
  type: string;
  institution?: string | null;
};

export async function scanReceipt(
  source: "camera" | "library",
  categories: string[],
  wallets: WalletInfo[],
): Promise<ScannedReceipt | null> {
  if (source === "camera") {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted)
      throw new Error("Izin kamera diperlukan untuk scan struk.");
  }

  const picked =
    source === "camera"
      ? await ImagePicker.launchCameraAsync({ quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 1,
        });
  if (picked.canceled) return null;

  // Perkecil supaya upload cepat dan hemat token
  const img = await ImageManipulator.manipulateAsync(
    picked.assets[0].uri,
    [{ resize: { width: 1280 } }],
    { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true },
  );

  if (!img.base64) throw new Error("Gagal memproses gambar. Coba lagi.");

  return api<ScannedReceipt>("/receipts/scan", {
    method: "POST",
    body: {
      image: img.base64,
      mimeType: "image/jpeg",
      categories,
      wallets: wallets.map((w) => ({
        name: w.name,
        type: w.type,
        institution: w.institution ?? undefined,
      })),
    },
  });
}
