import { useState, useEffect, useCallback } from "react";
import { 
  getAllDrafts, 
  getDraft, 
  saveDraft, 
  deleteDraft, 
  getRecentDrafts,
  type Draft 
} from "@/lib/draftStorage";

export function useDraftStorage() {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(true);

  // Load drafts on mount
  useEffect(() => {
    try {
      const allDrafts = getAllDrafts();
      setDrafts(allDrafts);
    } catch (error) {
      console.error("Error loading drafts:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Save draft
  const save = useCallback((draft: Omit<Draft, "id" | "createdAt" | "updatedAt"> & { id?: string }) => {
    try {
      const savedDraft = saveDraft(draft);
      setDrafts(getAllDrafts());
      return savedDraft;
    } catch (error) {
      console.error("Error saving draft:", error);
      throw error;
    }
  }, []);

  // Delete draft
  const remove = useCallback((id: string) => {
    try {
      const success = deleteDraft(id);
      if (success) {
        setDrafts(getAllDrafts());
      }
      return success;
    } catch (error) {
      console.error("Error deleting draft:", error);
      return false;
    }
  }, []);

  // Get single draft
  const get = useCallback((id: string) => {
    return getDraft(id);
  }, []);

  // Get recent drafts
  const getRecent = useCallback((limit?: number) => {
    return getRecentDrafts(limit);
  }, []);

  return {
    drafts,
    loading,
    save,
    remove,
    get,
    getRecent,
  };
}

// Hook for auto-saving
export function useAutoSave<T>(
  data: T,
  saveFn: (data: T) => void,
  delay: number = 30000 // 30 seconds
) {
  useEffect(() => {
    const timer = setTimeout(() => {
      saveFn(data);
    }, delay);

    return () => clearTimeout(timer);
  }, [data, saveFn, delay]);
}
