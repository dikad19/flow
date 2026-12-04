import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import { WalletType } from "../lib/finance";
import { useColors } from "../lib/theme";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

// Nama ikon dari BE (gaya lucide) -> MaterialCommunityIcons
const CATEGORY_ICON: Record<string, string> = {
  briefcase: "briefcase-outline",
  gift: "gift-outline",
  storefront: "storefront-outline",
  "chart-line": "chart-line",
  laptop: "laptop",
  house: "home-city-outline",
  "cash-plus": "cash-plus",
  home: "home-outline",
  "shopping-cart": "cart-outline",
  zap: "lightning-bolt-outline",
  bus: "bus",
  stethoscope: "stethoscope",
  "graduation-cap": "school-outline",
  receipt: "receipt",
  "shield-check": "shield-check-outline",
  utensils: "silverware-fork-knife",
  clapperboard: "movie-open-outline",
  "shopping-bag": "shopping-outline",
  tv: "television-play",
  "hand-heart": "hand-heart-outline",
  heart: "heart-outline",
  plane: "airplane",
  "gamepad-2": "gamepad-variant-outline",
  "circle-ellipsis": "dots-horizontal-circle-outline",
};

const WALLET_ICON: Record<WalletType, string> = {
  CASH: "cash",
  BANK: "bank-outline",
  EWALLET: "wallet-outline",
  CREDIT_CARD: "credit-card-outline",
  PAYLATER: "calendar-clock-outline",
  SAVINGS: "piggy-bank-outline",
  INVESTMENT: "chart-line",
  OTHER: "dots-horizontal-circle-outline",
};

export const WALLET_COLOR: Record<WalletType, string> = {
  CASH: "#12B76A",
  BANK: "#2E90FA",
  EWALLET: "#7A5AF8",
  CREDIT_CARD: "#344054",
  PAYLATER: "#F79009",
  SAVINGS: "#06AED4",
  INVESTMENT: "#0E9384",
  OTHER: "#667085",
};

// Kategori default di BE bernama Inggris; tampilkan dalam Indonesia
const CATEGORY_LABEL: Record<string, string> = {
  // Pemasukan
  Salary: "Gaji",
  "Bonus & Allowances": "Bonus & Tunjangan",
  "Business Income": "Pendapatan Usaha",
  "Investment Returns": "Hasil Investasi",
  Freelance: "Pekerjaan Lepas",
  "Rental Income": "Pendapatan Sewa",
  "Other Income": "Pemasukan Lainnya",

  // Pengeluaran esensial
  Housing: "Tempat Tinggal",
  Groceries: "Kebutuhan Pokok",
  "Bills & Utilities": "Tagihan & Utilitas",
  Transportation: "Transportasi",
  Healthcare: "Kesehatan",
  Education: "Pendidikan",
  "Debt & Installments": "Utang & Cicilan",
  Insurance: "Asuransi",

  // Pengeluaran non-esensial
  "Dining Out": "Makan di Luar",
  Entertainment: "Hiburan",
  Shopping: "Belanja",
  Subscriptions: "Langganan",
  "Gifts & Donations": "Hadiah & Donasi",
  "Personal Care": "Perawatan Diri",
  "Travel & Vacation": "Liburan & Perjalanan",
  Hobbies: "Hobi",
  "Other Expenses": "Pengeluaran Lainnya",
};

export const categoryLabel = (name: string) => CATEGORY_LABEL[name] ?? name;

export function Glyph({
  name,
  size = 44,
  tint,
  bg,
}: {
  name: string;
  size?: number;
  tint?: string;
  bg?: string;
}) {
  const c = useColors();
  return (
    <View
      style={[
        styles.box,
        {
          width: size,
          height: size,
          borderRadius: 6,
          backgroundColor: bg ?? c.paper,
        },
      ]}
    >
      <MaterialCommunityIcons
        name={name as IconName}
        size={size * 0.7}
        color={tint ?? c.primary}
      />
    </View>
  );
}

/** Nama ikon MaterialCommunityIcons untuk ikon kategori dari BE. */
export const CategoryIconName = (icon?: string | null) =>
  (icon && CATEGORY_ICON[icon]) || "tag-outline";

export function CategoryGlyph({
  icon,
  size,
}: {
  icon?: string | null;
  size?: number;
}) {
  return <Glyph name={CategoryIconName(icon)} size={size} />;
}

export function WalletGlyph({
  type,
  size,
}: {
  type: WalletType;
  size?: number;
}) {
  return <Glyph name={WALLET_ICON[type] ?? "wallet-outline"} size={size} />;
}

export function TransferGlyph({ size }: { size?: number }) {
  return <Glyph name="swap-horizontal" size={size} />;
}

const styles = StyleSheet.create({
  box: { alignItems: "center", justifyContent: "center" },
});
