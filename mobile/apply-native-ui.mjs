// Pakai: node apply-native-ui.mjs path/ke/add.tsx
// Taruh add-native-ui.tsx di folder yang sama dengan skrip ini.
import { readFileSync, writeFileSync } from "node:fs";

const file = process.argv[2];
if (!file) throw new Error("Sebutkan path file layar tambah transaksi");

const read = (p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const original = read(file);
const parts = read(new URL("./add-native-ui.tsx", import.meta.url))
  .split(/(?=\/\* =+ \d\.)/)
  .slice(1)
  .map((p) => p.slice(p.indexOf("*/") + 2).trim());
const [sizes, select, detail, icon, styles] = parts;

let out = original;
function swap(pattern, value, name) {
  // Berhenti tanpa menulis apa pun kalau ada bagian yang tidak cocok
  if (!pattern.test(out)) throw new Error(`Bagian tidak ditemukan: ${name}`);
  out = out.replace(pattern, () => value);
}

for (const line of sizes.split("\n")) {
  const name = line.match(/^const (\w+)/)?.[1];
  if (name) swap(new RegExp(`^const ${name} = .*$`, "m"), line, name);
}
swap(
  /<View style=\{\[\{ gap: 6 \}, half[\s\S]*?(?=<BottomSheet)/,
  select.split("{/* <BottomSheet")[0],
  "SelectField",
);
swap(
  /<View style=\{styles\.section\}>\s*<SectionTitle>\{t\("addTx\.detail"\)\}[\s\S]*?(?=\{isShared \? \(\s*<ToggleRow)/,
  detail + "\n\n      ",
  "Detail",
);
swap(/<Glyph\s+name=\{CategoryIconName\(c\.icon\)\}[\s\S]*?\/>/, icon, "Ikon");
swap(/<SectionTitle>\{t\("addTx\.amount"\)\}<\/SectionTitle>\s*/, "", "Judul nominal");
swap(/const makeStyles =[\s\S]*$/, styles + "\n", "makeStyles");

writeFileSync(file + ".bak", original);
writeFileSync(file, out);
console.log("Selesai. Cadangan:", file + ".bak");
