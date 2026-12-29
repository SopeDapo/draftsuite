import { and, eq } from 'drizzle-orm';
import { reminders } from '@shared/schema';

export function reminderBelongsToUser(reminder: { userId: string }, userId: string): boolean { return reminder.userId === userId; }

export async function findOwnedReminder(database: any, reminderId: string, userId: string) {
  return database.select({ id: reminders.id }).from(reminders).where(and(eq(reminders.id, reminderId), eq(reminders.userId, userId))).limit(1);
}

export async function markOwnedReminderSent(database: any, reminderId: string, userId: string, sentAt: Date) {
  return database.update(reminders).set({ sentAt }).where(and(eq(reminders.id, reminderId), eq(reminders.userId, userId))).returning({ id: reminders.id });
}
