import { z } from "zod";

// Draft schema for validation
export const draftSchema = z.object({
  id: z.string(),
  title: z.string(),
  type: z.enum(["proposal", "service-agreement", "nda", "invoice", "quotation", "receipt"]),
  data: z.record(z.string(), z.any()),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Draft = z.infer<typeof draftSchema>;

const STORAGE_KEY = "clientdocs_drafts";

// Get all drafts from localStorage
export function getAllDrafts(): Draft[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Error loading drafts:", error);
    return [];
  }
}

// Get a single draft by ID
export function getDraft(id: string): Draft | null {
  const drafts = getAllDrafts();
  return drafts.find(draft => draft.id === id) || null;
}

// Save a new draft or update existing
export function saveDraft(draft: Omit<Draft, "id" | "createdAt" | "updatedAt"> & { id?: string }): Draft {
  const drafts = getAllDrafts();
  const now = new Date().toISOString();
  
  if (draft.id) {
    // Update existing draft
    const index = drafts.findIndex(d => d.id === draft.id);
    if (index !== -1) {
      const updatedDraft: Draft = {
        ...draft as Draft,
        updatedAt: now,
      };
      drafts[index] = updatedDraft;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
      return updatedDraft;
    }
  }
  
  // Create new draft
  const newDraft: Draft = {
    id: crypto.randomUUID(),
    title: draft.title,
    type: draft.type,
    data: draft.data,
    createdAt: now,
    updatedAt: now,
  };
  
  drafts.push(newDraft);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
  return newDraft;
}

// Delete a draft
export function deleteDraft(id: string): boolean {
  try {
    const drafts = getAllDrafts();
    const filtered = drafts.filter(draft => draft.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    return true;
  } catch (error) {
    console.error("Error deleting draft:", error);
    return false;
  }
}

// Clear all drafts
export function clearAllDrafts(): void {
  localStorage.removeItem(STORAGE_KEY);
}

// Get drafts count
export function getDraftsCount(): number {
  return getAllDrafts().length;
}

// Get recent drafts (sorted by updatedAt)
export function getRecentDrafts(limit: number = 10): Draft[] {
  const drafts = getAllDrafts();
  return drafts
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, limit);
}

// Get drafts by type
export function getDraftsByType(type: Draft["type"]): Draft[] {
  const drafts = getAllDrafts();
  return drafts.filter(draft => draft.type === type);
}
