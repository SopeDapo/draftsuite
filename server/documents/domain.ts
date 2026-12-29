import type { BusinessProfileData } from "./types";

type DuplicateSource = {
  clientId: string | null; templateType: string; title: string; clientName: string | null;
  amount: string | null; dueDate: Date | null; metadata: string | null; content: Record<string, unknown> | null;
};

export function buildDuplicateDocument(source: DuplicateSource, userId: string, trackingToken: string) {
  return {
    userId, clientId: source.clientId, templateType: source.templateType, title: `${source.title} (Copy)`,
    clientName: source.clientName, amount: source.amount, status: "draft", dueDate: source.dueDate,
    metadata: source.metadata, content: source.content, trackingToken, viewCount: 0,
  };
}

export function buildBusinessProfileValues(userId: string, profile: BusinessProfileData) {
  return { ...profile, userId, updatedAt: new Date() };
}
