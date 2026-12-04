import type { MaterialCommunityIcons } from "@expo/vector-icons";

export type GoalIconName = keyof typeof MaterialCommunityIcons.glyphMap;

/** Ikon untuk target yang tidak cocok dengan kata kunci mana pun ("lainnya"). */
export const GOAL_ICON_OTHER: GoalIconName = "dots-horizontal-circle-outline";

/**
 * Urutan penting: aturan paling atas yang cocok yang dipakai.
 * Kata kunci Indonesia dan Inggris. Aturan pencocokan per kata kunci:
 * - mengandung spasi  : dicari sebagai frasa di seluruh nama
 * - panjang <= 3      : harus sama persis dengan satu kata (hindari salah cocok)
 * - lainnya           : kata diawali kata kunci, atau (>= 5 huruf) mengandung-nya
 */
const RULES: { icon: GoalIconName; words: string[] }[] = [
  {
    icon: "shield-check-outline",
    words: ["darurat", "emergency", "cadangan", "reserve", "rainy day"],
  },
  {
    icon: "mosque",
    words: ["umroh", "umrah", "haji", "hajj", "pilgrimage", "ibadah"],
  },
  {
    icon: "heart-pulse",
    words: [
      "kesehatan",
      "health",
      "medis",
      "medical",
      "operasi",
      "surgery",
      "dokter",
      "doctor",
      "hospital",
      "obat",
      "rumah sakit",
    ],
  },
  { icon: "shield-account-outline", words: ["asuransi", "insurance"] },
  {
    icon: "airplane",
    words: [
      "liburan",
      "libur",
      "holiday",
      "vacation",
      "travel",
      "trip",
      "wisata",
      "jalan jalan",
      "tour",
      "flight",
      "tiket",
      "ticket",
    ],
  },
  {
    icon: "ring",
    words: [
      "nikah",
      "menikah",
      "pernikahan",
      "wedding",
      "married",
      "marriage",
      "lamaran",
      "engagement",
      "honeymoon",
    ],
  },
  {
    icon: "school-outline",
    words: [
      "kuliah",
      "college",
      "university",
      "universitas",
      "sekolah",
      "school",
      "pendidikan",
      "education",
      "beasiswa",
      "tuition",
      "spp",
      "course",
      "kursus",
      "bootcamp",
      "study",
      "belajar",
      "wisuda",
      "s2",
      "s3",
    ],
  },
  {
    icon: "baby-face-outline",
    words: [
      "bayi",
      "baby",
      "anak",
      "child",
      "kids",
      "melahirkan",
      "lahiran",
      "kelahiran",
      "newborn",
      "pregnancy",
      "hamil",
    ],
  },
  {
    icon: "home-outline",
    words: [
      "rumah",
      "house",
      "home",
      "apartemen",
      "apartment",
      "kpr",
      "mortgage",
      "kontrakan",
      "kos",
      "renovasi",
      "renovation",
      "tanah",
      "land",
    ],
  },
  {
    icon: "car-outline",
    words: ["mobil", "car", "kendaraan", "vehicle", "suv"],
  },
  {
    icon: "motorbike",
    words: ["motor", "motorcycle", "vespa", "scooter"],
  },
  { icon: "bicycle", words: ["sepeda", "bike", "bicycle"] },
  {
    icon: "cellphone",
    words: [
      "hp",
      "handphone",
      "phone",
      "iphone",
      "smartphone",
      "ponsel",
      "gadget",
      "tablet",
      "ipad",
    ],
  },
  {
    icon: "laptop",
    words: ["laptop", "komputer", "computer", "pc", "macbook", "notebook"],
  },
  { icon: "camera-outline", words: ["kamera", "camera"] },
  {
    icon: "gamepad-variant-outline",
    words: [
      "game",
      "gaming",
      "ps5",
      "playstation",
      "console",
      "konsol",
      "xbox",
      "nintendo",
    ],
  },
  {
    icon: "chart-line",
    words: [
      "investasi",
      "investment",
      "invest",
      "saham",
      "stock",
      "reksadana",
      "crypto",
      "kripto",
      "bitcoin",
      "emas",
      "gold",
      "obligasi",
      "bond",
      "trading",
    ],
  },
  {
    icon: "palm-tree",
    words: ["pensiun", "retirement", "pension", "hari tua"],
  },
  {
    icon: "cash-minus",
    words: ["utang", "hutang", "debt", "cicilan", "loan", "pinjaman", "kredit"],
  },
  {
    icon: "store-outline",
    words: [
      "usaha",
      "bisnis",
      "business",
      "modal",
      "startup",
      "toko",
      "shop",
      "store",
      "warung",
    ],
  },
  {
    icon: "gift-outline",
    words: ["hadiah", "gift", "kado", "ultah", "birthday", "surprise"],
  },
  {
    icon: "hand-heart-outline",
    words: [
      "sedekah",
      "donasi",
      "donation",
      "charity",
      "zakat",
      "infaq",
      "wakaf",
    ],
  },
  {
    icon: "sofa-outline",
    words: [
      "kulkas",
      "fridge",
      "tv",
      "televisi",
      "television",
      "mesin cuci",
      "washing machine",
      "ac",
      "furniture",
      "sofa",
      "kasur",
      "mattress",
      "perabot",
      "elektronik",
      "electronics",
    ],
  },
  {
    icon: "hanger",
    words: [
      "baju",
      "clothes",
      "sepatu",
      "shoes",
      "tas",
      "bag",
      "fashion",
      "jam tangan",
      "watch",
      "perhiasan",
      "jewelry",
    ],
  },
  {
    icon: "music",
    words: ["gitar", "guitar", "piano", "musik", "music", "konser", "concert"],
  },
  {
    icon: "dumbbell",
    words: ["gym", "fitness", "olahraga", "sport", "marathon", "lari"],
  },
  {
    icon: "silverware-fork-knife",
    words: ["makan", "dinner", "kuliner", "food", "restoran", "restaurant"],
  },
  {
    icon: "paw",
    words: ["kucing", "cat", "anjing", "dog", "hewan", "pet", "pets"],
  },
  {
    icon: "piggy-bank-outline",
    words: ["tabungan", "savings", "nabung"],
  },
];

function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function matches(text: string, tokens: string[], kw: string): boolean {
  if (kw.includes(" ")) return text.includes(kw);
  if (kw.length <= 3) return tokens.includes(kw);
  return tokens.some(
    (tok) => tok.startsWith(kw) || (kw.length >= 5 && tok.includes(kw)),
  );
}

/** Ikon target berdasarkan kata di nama target; "lainnya" kalau tidak ada yang cocok. */
export function goalIcon(name: string): GoalIconName {
  const text = normalize(name);
  if (!text) return GOAL_ICON_OTHER;
  const tokens = text.split(" ");
  for (const rule of RULES) {
    if (rule.words.some((kw) => matches(text, tokens, kw))) return rule.icon;
  }
  return GOAL_ICON_OTHER;
}
