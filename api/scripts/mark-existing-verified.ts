import { prisma } from "../src/lib/prisma";

/**
 * Jalankan SEKALI, SEBELUM fitur verifikasi email di-deploy.
 *
 * Akun lama (dibuat sebelum ada verifikasi) punya emailVerified = null, jadi
 * setelah fitur aktif mereka akan diminta verifikasi saat login. Script ini
 * menandai semua akun email+password yang sudah ada sebagai terverifikasi.
 *
 *   cd api
 *   npx tsx --env-file=.env scripts/mark-existing-verified.ts
 */
async function main() {
  const res = await prisma.user.updateMany({
    where: { emailVerified: null, googleId: null },
    data: { emailVerified: new Date() },
  });
  console.log(`Selesai: ${res.count} akun ditandai terverifikasi.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
