import "dotenv/config";
import { app } from "./app";
import { checkMailerConfig } from "./lib/mailer";
import { finalizeDueChallenges } from "./services/challenges";
import { runProgressJob } from "./services/gamification.service";
import { startPushDispatcher } from "./services/push";
import { startReminders } from "./services/reminders";

const JOB_INTERVAL_MS = 15 * 60 * 1000;
let jobRunning = false;

async function runJobs() {
  if (jobRunning) return; // jangan sampai tumpang tindih
  jobRunning = true;
  try {
    await runProgressJob();
    await finalizeDueChallenges();
  } catch (e) {
    console.error("[jobs]", e);
  } finally {
    jobRunning = false;
  }
}

async function main() {
  await checkMailerConfig();

  app.listen(process.env.PORT ?? 3000, () => {
    console.log("running");
    startReminders();
    startPushDispatcher();
    void runJobs();
    setInterval(runJobs, JOB_INTERVAL_MS);
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
