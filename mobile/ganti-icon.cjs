// Jalankan dari folder mobile:
//   node ganti-ikon.cjs           -> hanya laporan, file tidak diubah
//   node ganti-ikon.cjs --tulis   -> terapkan perubahan
const fs = require("fs");
const path = require("path");

const glyphs = (n) =>
  require(
    path.join(
      process.cwd(),
      "node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps",
      n + ".json",
    ),
  );
const ION = glyphs("Ionicons");
const MCI = glyphs("MaterialCommunityIcons");
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// Padanan yang namanya berbeda (kunci tanpa akhiran -outline / -sharp)
const MAP = {
  add: "plus",
  "add-circle": "plus-circle",
  remove: "minus",
  "remove-circle": "minus-circle",
  albums: "layers",
  "alert-circle": "alert-circle",
  warning: "alert",
  "information-circle": "information",
  "help-circle": "help-circle",
  "arrow-back": "arrow-left",
  "arrow-forward": "arrow-right",
  "arrow-up": "arrow-up",
  "arrow-down": "arrow-down",
  "chevron-back": "chevron-left",
  "chevron-forward": "chevron-right",
  "swap-horizontal": "swap-horizontal",
  "swap-vertical": "swap-vertical",
  checkmark: "check",
  "checkmark-circle": "check-circle",
  "checkmark-done": "check-all",
  close: "close",
  "close-circle": "close-circle",
  ellipse: "circle",
  "ellipsis-horizontal": "dots-horizontal",
  "ellipsis-vertical": "dots-vertical",
  checkbox: "checkbox-marked",
  square: "checkbox-blank",
  search: "magnify",
  scan: "line-scan",
  notifications: "bell",
  mail: "email",
  "mail-unread": "email-alert",
  "mail-open": "email-open",
  person: "account",
  "person-add": "account-plus",
  "person-remove": "account-minus",
  "person-circle": "account-circle",
  people: "account-group",
  "lock-closed": "lock",
  "lock-open": "lock-open",
  keypad: "dialpad",
  "log-out": "logout",
  "log-in": "login",
  trash: "trash-can",
  create: "square-edit-outline",
  pencil: "pencil",
  settings: "cog",
  options: "tune",
  language: "translate",
  contrast: "theme-light-dark",
  sunny: "weather-sunny",
  moon: "weather-night",
  "pie-chart": "chart-pie",
  "bar-chart": "chart-bar",
  "stats-chart": "chart-bar",
  "trending-up": "trending-up",
  "trending-down": "trending-down",
  calendar: "calendar",
  time: "clock",
  receipt: "receipt",
  cash: "cash",
  card: "credit-card",
  wallet: "wallet",
  pricetag: "tag",
  pricetags: "tag-multiple",
  "document-text": "file-document",
  document: "file",
  "cloud-offline": "cloud-off",
  "cloud-upload": "cloud-upload",
  "cloud-download": "cloud-download",
  download: "download",
  share: "share-variant",
  "share-social": "share-variant",
  copy: "content-copy",
  camera: "camera",
  image: "image",
  images: "image-multiple",
  home: "home",
  heart: "heart",
  flag: "flag",
  trophy: "trophy",
  medal: "medal",
  ribbon: "ribbon",
  star: "star",
  flame: "fire",
  flash: "flash",
  sparkles: "creation",
  bulb: "lightbulb",
  gift: "gift",
  rocket: "rocket-launch",
  "shield-checkmark": "shield-check",
  "finger-print": "fingerprint",
  eye: "eye",
  "eye-off": "eye-off",
  key: "key",
  refresh: "refresh",
  sync: "sync",
  archive: "archive",
  repeat: "repeat",
  restaurant: "silverware-fork-knife",
  "fast-food": "food",
  cafe: "coffee",
  car: "car",
  bus: "bus",
  airplane: "airplane",
  bicycle: "bike",
  cart: "cart",
  bag: "shopping",
  basket: "basket",
  medkit: "medical-bag",
  fitness: "dumbbell",
  school: "school",
  book: "book",
  briefcase: "briefcase",
  business: "office-building",
  "game-controller": "controller-classic",
  film: "filmstrip",
  "musical-notes": "music",
  paw: "paw",
  shirt: "tshirt-crew",
  construct: "tools",
  build: "wrench",
  water: "water",
  bed: "bed",
  call: "phone",
  "phone-portrait": "cellphone",
  "logo-google": "google",
  apps: "apps",
  grid: "view-grid",
  list: "format-list-bulleted",
  menu: "menu",
  "paper-plane": "send",
  send: "send",
  location: "map-marker",
  globe: "earth",
  leaf: "leaf",
};

const unresolved = new Set();

function convert(name) {
  if (!has(ION, name)) return null;
  const outline = /-outline$/.test(name);
  const base = name.replace(/-(outline|sharp)$/, "");
  const target = MAP[base] || base;
  const options = outline
    ? [target + "-outline", target, name]
    : [target, name];
  const found = options.find((o) => has(MCI, o));
  if (!found) unresolved.add(name);
  return found && found !== name ? found : null;
}

const swap = (text, test) =>
  text.replace(/(["'])([a-z0-9-]+)\1/g, (m, q, n) => {
    const to = test(n) ? convert(n) : null;
    return to ? q + to + q : m;
  });
const all = () => true;

function transform(src) {
  // 1) nama berakhiran -outline / -sharp dan nama yang jelas-jelas ikon
  let out = swap(src, (n) =>
    /-(outline|sharp)$|^(chevron|checkmark|ellipsis|logo)-|^arrow-(back|forward)$/.test(
      n,
    ),
  );
  // 2) isi tag <Ionicons ... />
  out = out.replace(/<(Ionicons|MaterialCommunityIcons)\b[\s\S]*?\/>/g, (tag) =>
    tag.replace(/\bname=(\{[^}]*\}|"[^"]*")/g, (a) => swap(a, all)),
  );
  // 3) prop atau properti bernama icon
  out = out.replace(/\bicon\s*[=:]\s*(\{[^}]*\}|"[^"]*"|'[^']*')/g, (a) =>
    swap(a, all),
  );
  // 4) ganti pustaka, tanpa impor ganda
  out = out.replace(/\bIonicons\b/g, "MaterialCommunityIcons");
  return out
    .replace(
      /MaterialCommunityIcons,\s*MaterialCommunityIcons\b/g,
      "MaterialCommunityIcons",
    )
    .replace(
      /(import \{ MaterialCommunityIcons \} from ["']@expo\/vector-icons["'];)(\r?\n\1)+/g,
      "$1",
    );
}

const walk = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory()
        ? walk(path.join(dir, e.name))
        : /\.tsx?$/.test(e.name)
          ? [path.join(dir, e.name)]
          : [],
    );

const write = process.argv.includes("--tulis");
let count = 0;
for (const file of walk(path.join(process.cwd(), "src"))) {
  const before = fs.readFileSync(file, "utf8");
  const after = transform(before);
  if (after === before) continue;
  count++;
  console.log("\n" + path.relative(process.cwd(), file));
  const a = before.split("\n"),
    b = after.split("\n");
  if (a.length === b.length)
    a.forEach(
      (line, i) => line !== b[i] && console.log(`  ${i + 1}: ${b[i].trim()}`),
    );
  if (write) fs.writeFileSync(file, after);
}
console.log(
  `\n${count} file ${write ? "diubah" : "akan diubah (tambahkan --tulis untuk menerapkan)"}.`,
);
if (unresolved.size)
  console.log(
    "Belum ada padanannya, cek manual: " + [...unresolved].join(", "),
  );
