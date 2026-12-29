import {deliverOnce} from '../jobs/notificationDelivery';
import cron, {type ScheduledTask} from "node-cron";
import { eq, and, lte, isNull } from "drizzle-orm";
import { db } from "../db";
import { reminders, trackedDocuments, clients, users } from "@shared/schema";
import { sendReminderEmail } from "./emailService";

let scheduledTask: ScheduledTask | null = null;

async function dispatchDueReminders() {
  try {
    const now = new Date();

    const dueReminders = await db
      .select({
        reminder: reminders,
        document: trackedDocuments,
        client: clients,
        user: users,
      })
      .from(reminders)
      .innerJoin(trackedDocuments, eq(reminders.documentId, trackedDocuments.id))
      .leftJoin(clients, eq(trackedDocuments.clientId, clients.id))
      .innerJoin(users, eq(reminders.userId, users.id))
      .where(
        and(
          eq(reminders.isCompleted, false),
          isNull(reminders.sentAt),
          lte(reminders.reminderDate, now)
        )
      );

    if (dueReminders.length === 0) {
      return;
    }

    console.log(`[reminderScheduler] ${dueReminders.length} reminder(s) due for dispatch`);

    for (const row of dueReminders) {
      const recipientEmail = row.client?.email;
      if (!recipientEmail) {
        console.warn(`[reminderScheduler] Skipping reminder ${row.reminder.id}: no client email`);
        continue;
      }

      try {
        await deliverOnce(`legacy:reminder:${row.reminder.id}`,()=>sendReminderEmail(
          recipientEmail,
          row.document.title,
          row.reminder.message || "",
          row.reminder.reminderDate.toISOString(),
          row.user.displayName || row.user.email
        ));

        await db
          .update(reminders)
          .set({ sentAt: new Date() })
          .where(eq(reminders.id, row.reminder.id));

        console.log("[reminderScheduler] Reminder delivery recorded");
      } catch (error) {
        console.error("[reminderScheduler] Delivery failed or uncertain; review ledger");
      }
    }
  } catch (error) {
    console.error("[reminderScheduler] Reminder cycle failed");
  }
}

export function startReminderScheduler() {
  if (scheduledTask) {
    return;
  }

  // Run every 15 minutes: dispatch reminders that are due.
  scheduledTask = cron.schedule("*/15 * * * *", dispatchDueReminders, {
    noOverlap: true,
    timezone: "UTC",
  });

  // Also run once shortly after startup to catch any reminders that became due while offline.
  setTimeout(() => {
    dispatchDueReminders();
  }, 10_000);

  console.log("[reminderScheduler] Reminder dispatch scheduler started (every 15 minutes)");
}

export function stopReminderScheduler() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}

export { dispatchDueReminders };
