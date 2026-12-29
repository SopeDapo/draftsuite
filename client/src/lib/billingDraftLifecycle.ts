export type BillingSaveState = "idle" | "saving" | "saved" | "error";

export interface BillingDraftTransport<T> {
  create(data: T): Promise<{ id: string; data?: T }>;
  update(id: string, data: T): Promise<{ id: string; data?: T }>;
  recover(key: string, data: T): void;
  clearRecovery(key: string): void;
}

/** Intent-gated, single-flight persistence used by both billing editors. */
export class BillingDraftLifecycle<T> {
  private id?: string;
  private intended = false;
  private firstSave?: Promise<string>;
  private timer?: ReturnType<typeof setTimeout>;
  state: BillingSaveState = "idle";
  constructor(private transport: BillingDraftTransport<T>, id?: string, private delay = 1500) {
    this.id = id;
    this.intended = Boolean(id);
    if (id) this.state = "saved";
  }
  get documentId() { return this.id; }
  get hasIntent() { return this.intended; }
  initialize(_data: T) { /* defaults/profile/client URL prefill never establish intent */ }
  markIntent(data: T) { this.intended = true; this.transport.recover(this.id || "new", data); this.schedule(data); }
  schedule(data: T) {
    if (!this.intended) return;
    if (this.timer) clearTimeout(this.timer);
    this.state = "saving";
    this.timer = setTimeout(() => { void this.save(data).catch(() => undefined); }, this.delay);
  }
  async save(data: T): Promise<string> {
    if (!this.intended) throw new Error("Meaningful content is required before saving");
    if (this.timer) { clearTimeout(this.timer); this.timer = undefined; }
    this.state = "saving";
    try {
      if (!this.id) {
        if (!this.firstSave) this.firstSave = this.transport.create(data).then(result => {
          this.id = result.id;
          this.transport.clearRecovery("new");
          return result.id;
        }).finally(() => { this.firstSave = undefined; });
        await this.firstSave;
      } else { await this.transport.update(this.id, data); this.transport.clearRecovery(this.id); }
      this.state = "saved";
      return this.id!;
    } catch (error) { this.state = "error"; throw error; }
  }
  dispose() { if (this.timer) clearTimeout(this.timer); this.timer = undefined; }
}

export function meaningfulBillingItem(item: { description?: unknown; quantity?: unknown; rate?: unknown; unitPrice?: unknown }) {
  return String(item.description || "").trim().length > 0 && Number(item.quantity) > 0 && Number(item.rate ?? item.unitPrice) >= 0;
}
