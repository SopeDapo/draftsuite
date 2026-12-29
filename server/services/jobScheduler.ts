import cron, {type ScheduledTask} from "node-cron";
import { runDueJobs } from "../jobs/outbox";

let task: ScheduledTask | null = null;
export function startJobScheduler() {
  if (task) return;
  task = cron.schedule("*/1 * * * *", () => runDueJobs().catch(()=>console.error("Background job cycle failed; will retry next minute")), { timezone: "UTC", noOverlap:true });
  setTimeout(() => void runDueJobs().catch(()=>console.error("Background job cycle failed; will retry next minute")), 3_000);
}
