const sharp = require("sharp");
const fs = require("node:fs");
const path = require("node:path");

const SRC = path.join(__dirname, "..", "assets", "images", "icon.png");
const OUT = path.join(__dirname, "..", "public");
const BG = "#FFFFFF";

fs.mkdirSync(OUT, { recursive: true });

async function plain(size, name) {
  await sharp(SRC)
    .resize(size, size, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toFile(path.join(OUT, name));
  console.log("ok", name);
}

async function maskable(size, name) {
  const inner = Math.round(size * 0.7);
  const logo = await sharp(SRC)
    .resize(inner, inner, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();
  await sharp({
    create: { width: size, height: size, channels: 4, background: BG },
  })
    .composite([{ input: logo, gravity: "center" }])
    .png()
    .toFile(path.join(OUT, name));
  console.log("ok", name);
}

async function apple(size, name) {
  await sharp(SRC)
    .resize(size, size, { fit: "contain", background: BG })
    .flatten({ background: BG })
    .png()
    .toFile(path.join(OUT, name));
  console.log("ok", name);
}

(async () => {
  await plain(192, "icon-192.png");
  await plain(512, "icon-512.png");
  await maskable(512, "icon-maskable-512.png");
  await apple(180, "apple-touch-icon.png");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
