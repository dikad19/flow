import "dotenv/config";
import { app } from "./app";
import { checkMailerConfig } from "./lib/mailer";
import { startPushDispatcher } from "./services/push";
import { startReminders } from "./services/reminders";

async function main() {
  // Di production: gagal start kalau email belum dikonfigurasi
  await checkMailerConfig();

  app.listen(process.env.PORT ?? 3000, () => {
    console.log("running");
    startReminders();
    startPushDispatcher();
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
