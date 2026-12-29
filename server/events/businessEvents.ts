import { businessEvents } from "@shared/schema";

export type EventWriter = { insert: (table: typeof businessEvents) => { values: (value: typeof businessEvents.$inferInsert) => Promise<unknown> } };

export function safeEventMetadata(value: Record<string, unknown> = {}) {
  const blocked = /token|secret|password|content|data|file|storage|key|image|blob/i;
  return Object.fromEntries(Object.entries(value).filter(([key, item]) => !blocked.test(key) && ["string", "number", "boolean"].includes(typeof item)));
}

export async function recordBusinessEvent(tx: EventWriter, value: Omit<typeof businessEvents.$inferInsert, "metadata"> & { metadata?: Record<string, unknown> }) {
  await tx.insert(businessEvents).values({ ...value, metadata: safeEventMetadata(value.metadata) });
}
