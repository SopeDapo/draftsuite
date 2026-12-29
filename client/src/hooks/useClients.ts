import { useState, useCallback } from "react";
import { useAuth } from "./useAuth";

export interface Client {
  id: string;
  userId: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  company: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClientWithStats {
  client: Client;
  stats: {
    totalInvoices: number;
    totalPaid: number;
    totalOverdue: number;
    totalRevenue: number;
    outstandingAmount: number;
  };
  documents: any[];
  requests: any[];
}

export function useClients() {
  const [loading, setLoading] = useState(false);
  const { user, loading: authLoading } = useAuth();

  const fetchClients = useCallback(async (): Promise<Client[] | null> => {
    if (!user) return null;

    try {
      setLoading(true);
      const response = await fetch("/api/clients", {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to fetch clients");
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error("Error fetching clients:", error);
      return null;
    } finally {
      setLoading(false);
    }
  }, [user]);

  const fetchClient = useCallback(async (clientId: string): Promise<ClientWithStats | null> => {
    if (!user) return null;

    try {
      setLoading(true);
      const response = await fetch(`/api/clients/${clientId}`, {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to fetch client");
      }

      const data = await response.json();
      const requestsResponse = await fetch(`/api/document-requests?clientId=${encodeURIComponent(clientId)}`, { credentials: "include" });
      return { ...data, requests: requestsResponse.ok ? await requestsResponse.json() : [] };
    } catch (error) {
      console.error("Error fetching client:", error);
      return null;
    } finally {
      setLoading(false);
    }
  }, [user]);

  const createClient = useCallback(async (clientData: {
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    company?: string;
    notes?: string;
  }): Promise<Client | null> => {
    if (!user) return null;

    try {
      setLoading(true);
      const response = await fetch("/api/clients", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(clientData),
      });

      if (!response.ok) {
        throw new Error("Failed to create client");
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error("Error creating client:", error);
      return null;
    } finally {
      setLoading(false);
    }
  }, [user]);

  const updateClient = useCallback(async (
    clientId: string,
    updates: Partial<Omit<Client, "id" | "userId" | "createdAt" | "updatedAt">>
  ): Promise<Client | null> => {
    if (!user) return null;

    try {
      setLoading(true);
      const response = await fetch(`/api/clients/${clientId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        throw new Error("Failed to update client");
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error("Error updating client:", error);
      return null;
    } finally {
      setLoading(false);
    }
  }, [user]);

  const deleteClient = useCallback(async (clientId: string): Promise<boolean> => {
    if (!user) return false;

    try {
      setLoading(true);
      const response = await fetch(`/api/clients/${clientId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to delete client");
      }

      return true;
    } catch (error) {
      console.error("Error deleting client:", error);
      return false;
    } finally {
      setLoading(false);
    }
  }, [user]);

  const searchClients = useCallback(async (query: string): Promise<Client[]> => {
    if (!user || query.length < 2) return [];

    try {
      const response = await fetch(`/api/clients/search/${encodeURIComponent(query)}`, {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to search clients");
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error("Error searching clients:", error);
      return [];
    }
  }, [user]);

  const findOrCreateClient = useCallback(async (clientData: {
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    company?: string;
  }): Promise<Client | null> => {
    if (!user) return null;

    try {
      const response = await fetch("/api/clients/find-or-create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(clientData),
      });

      if (!response.ok) {
        throw new Error("Failed to find or create client");
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error("Error finding/creating client:", error);
      return null;
    }
  }, [user]);

  return {
    authLoading,
    loading,
    fetchClients,
    fetchClient,
    createClient,
    updateClient,
    deleteClient,
    searchClients,
    findOrCreateClient,
  };
}


