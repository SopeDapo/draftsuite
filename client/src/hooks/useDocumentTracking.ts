import { useState, useEffect, useCallback } from "react";
import { useAuth } from "./useAuth";

export interface TrackedDocument {
  id: string;
  userId: string;
  clientId: string | null;
  templateType: string;
  title: string;
  clientName: string | null;
  amount: string | null;
  status: "draft" | "sent" | "unpaid" | "paid" | "overdue" | "cancelled" | "finalized" | "completed" | "sent_for_signature" | "signed";
  dueDate: string | null;
  completedAt: string | null;
  paidAt: string | null;
  paymentMethod: string | null;
  paymentReference: string | null;
  paymentNotes: string | null;
  metadata: string | null;
  content: Record<string, unknown> | null;
  documentNumber: string | null;
  sourceDocumentId: string | null;
  finalizedAt: string | null;
  trackingToken: string | null;
  viewCount: number;
  firstViewedAt: string | null;
  lastViewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Reminder {
  id: string;
  userId: string;
  documentId: string;
  reminderDate: string;
  message: string | null;
  isCompleted: boolean;
  completedAt: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface DocumentSummary {
  totalDocuments: number;
  activeCount: number;
  completedCount: number;
  overdueCount: number;
  pendingRemindersCount: number;
  recentDocuments: TrackedDocument[];
}

export interface DocumentsByStatus {
  active: TrackedDocument[];
  completed: TrackedDocument[];
  overdue: TrackedDocument[];
  total: number;
}

export function useDocumentTracking() {
  const { user } = useAuth();
  const [documents, setDocuments] = useState<TrackedDocument[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch all documents
  const fetchDocuments = useCallback(async (status?: string, templateType?: string) => {
    if (!user) return;

    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (status) params.append("status", status);
      if (templateType) params.append("templateType", templateType);

      const response = await fetch(`/api/documents?${params.toString()}`, {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to fetch documents");
      }

      const data = await response.json();
      setDocuments(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      console.error("Error fetching documents:", err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Fetch documents by status categories
  const fetchDocumentsByStatus = useCallback(async (): Promise<DocumentsByStatus | null> => {
    if (!user) return null;

    try {
      const response = await fetch("/api/documents/by-status", {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch documents by status: ${response.status}`);
      }

      return await response.json();
    } catch (err) {
      console.error("Error fetching documents by status:", err);
      return null;
    }
  }, [user]);

  // Fetch dashboard summary
  const fetchDashboardSummary = useCallback(async (): Promise<DocumentSummary | null> => {
    if (!user) return null;

    try {
      const response = await fetch("/api/documents/dashboard/summary", {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to fetch dashboard summary");
      }

      return await response.json();
    } catch (err) {
      console.error("Error fetching dashboard summary:", err);
      return null;
    }
  }, [user]);

  // Create a tracked document
  const createDocument = useCallback(async (documentData: {
    templateType: string;
    title: string;
    clientName?: string;
    amount?: string;
    status?: string;
    dueDate?: string;
    metadata?: any;
    content?: Record<string, unknown>;
  }): Promise<TrackedDocument | null> => {
    if (!user) return null;

    try {
      const response = await fetch("/api/documents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(documentData),
      });

      if (!response.ok) {
        throw new Error("Failed to create document");
      }

      const newDocument = await response.json();
      setDocuments((prev) => [newDocument, ...prev]);
      return newDocument;
    } catch (err) {
      console.error("Error creating document:", err);
      return null;
    }
  }, [user]);

  // Update a tracked document
  const updateDocument = useCallback(async (
    id: string,
    updates: Partial<Omit<TrackedDocument, "id" | "userId" | "createdAt" | "updatedAt">>
  ): Promise<TrackedDocument | null> => {
    if (!user) return null;

    try {
      const response = await fetch(`/api/documents/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        throw new Error("Failed to update document");
      }

      const updatedDocument = await response.json();
      setDocuments((prev) =>
        prev.map((doc) => (doc.id === id ? updatedDocument : doc))
      );
      return updatedDocument;
    } catch (err) {
      console.error("Error updating document:", err);
      return null;
    }
  }, [user]);

  // Delete a tracked document
  const deleteDocument = useCallback(async (id: string): Promise<boolean> => {
    if (!user) return false;

    try {
      const response = await fetch(`/api/documents/${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to delete document");
      }

      setDocuments((prev) => prev.filter((doc) => doc.id !== id));
      return true;
    } catch (err) {
      console.error("Error deleting document:", err);
      return false;
    }
  }, [user]);

  // Get a single document
  const getDocument = useCallback(async (id: string): Promise<TrackedDocument | null> => {
    if (!user) return null;

    try {
      const response = await fetch(`/api/documents/${id}`, {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to fetch document");
      }

      return await response.json();
    } catch (err) {
      console.error("Error fetching document:", err);
      return null;
    }
  }, [user]);

  // Load documents on mount
  useEffect(() => {
    if (user) {
      fetchDocuments();
    }
  }, [user, fetchDocuments]);

  return {
    documents,
    loading,
    error,
    fetchDocuments,
    fetchDocumentsByStatus,
    fetchDashboardSummary,
    createDocument,
    updateDocument,
    deleteDocument,
    getDocument,
  };
}

export function useReminders() {
  const { user } = useAuth();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch all reminders
  const fetchReminders = useCallback(async (pending?: boolean) => {
    if (!user) return;

    setLoading(true);
    try {
      const params = pending ? "?pending=true" : "";
      const response = await fetch(`/api/reminders${params}`, {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to fetch reminders");
      }

      const data = await response.json();
      setReminders(data);
    } catch (err) {
      console.error("Error fetching reminders:", err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Fetch reminders for a specific document
  const fetchDocumentReminders = useCallback(async (documentId: string): Promise<Reminder[]> => {
    if (!user) return [];

    try {
      const response = await fetch(`/api/reminders/document/${documentId}`, {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to fetch document reminders");
      }

      return await response.json();
    } catch (err) {
      console.error("Error fetching document reminders:", err);
      return [];
    }
  }, [user]);

  // Create a reminder
  const createReminder = useCallback(async (reminderData: {
    documentId: string;
    reminderDate: string;
    message?: string;
  }): Promise<Reminder | null> => {
    if (!user) return null;

    try {
      const response = await fetch("/api/reminders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(reminderData),
      });

      if (!response.ok) {
        throw new Error("Failed to create reminder");
      }

      const newReminder = await response.json();
      setReminders((prev) => [...prev, newReminder]);
      return newReminder;
    } catch (err) {
      console.error("Error creating reminder:", err);
      return null;
    }
  }, [user]);

  // Mark reminder as completed
  const completeReminder = useCallback(async (id: string): Promise<boolean> => {
    if (!user) return false;

    try {
      const response = await fetch(`/api/reminders/${id}/complete`, {
        method: "PATCH",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to complete reminder");
      }

      const updatedReminder = await response.json();
      setReminders((prev) =>
        prev.map((reminder) => (reminder.id === id ? updatedReminder : reminder))
      );
      return true;
    } catch (err) {
      console.error("Error completing reminder:", err);
      return false;
    }
  }, [user]);

  // Delete a reminder
  const deleteReminder = useCallback(async (id: string): Promise<boolean> => {
    if (!user) return false;

    try {
      const response = await fetch(`/api/reminders/${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to delete reminder");
      }

      setReminders((prev) => prev.filter((reminder) => reminder.id !== id));
      return true;
    } catch (err) {
      console.error("Error deleting reminder:", err);
      return false;
    }
  }, [user]);

  // Load pending reminders on mount
  useEffect(() => {
    if (user) {
      fetchReminders(true);
    }
  }, [user, fetchReminders]);

  return {
    reminders,
    loading,
    fetchReminders,
    fetchDocumentReminders,
    createReminder,
    completeReminder,
    deleteReminder,
  };
}
