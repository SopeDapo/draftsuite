export const REQUEST_JOB_TYPES = ["request.initial_email", "request.resend_email", "request.reminder_email"] as const;
export type RequestJobType = typeof REQUEST_JOB_TYPES[number];

export function retryDelayMs(attempts: number) {
  return Math.min(60 * 60_000, Math.max(30_000, 30_000 * 2 ** Math.max(0, attempts - 1)));
}

export function canClaimJob(status: string, runAt: Date, leaseExpiresAt: Date | null, now = new Date()) {
  return (status === "pending" && runAt <= now) || (status === "processing" && Boolean(leaseExpiresAt && leaseExpiresAt <= now));
}

export function requestDeliveryKey(requestId: string, kind: "initial" | "resend", deliveryVersion: number) {
  return `request:${requestId}:${kind}:${deliveryVersion}`;
}

export function requestReminderKey(requestId: string, reminderNumber: number) {
  return `request:${requestId}:reminder:${reminderNumber}`;
}
