import { useState, useEffect } from "react";
import { useAuth } from "./useAuth";

export interface SubscriptionStatus {
  tier: "free" | "pro";
  status: "active" | "cancelled" | "expired";
  templateUsage: Record<string, number>; // Lifetime usage per template
}

export function useSubscription() {
  const { isAuthenticated } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      fetchSubscriptionStatus();
    } else {
      setSubscription(null);
      setLoading(false);
    }
  }, [isAuthenticated]);

  const fetchSubscriptionStatus = async () => {
    try {
      const response = await fetch("/api/subscription/status", {
        credentials: "include",
      });

      if (response.ok) {
        const data = await response.json();
        setSubscription(data);
      } else {
        setError("Failed to fetch subscription status");
      }
    } catch (err) {
      setError("Failed to fetch subscription status");
    } finally {
      setLoading(false);
    }
  };

  const logExport = async (templateType: string) => {
    try {
      await fetch("/api/exports/log", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ templateType }),
      });

      // Refresh subscription status
      await fetchSubscriptionStatus();
    } catch (err) {
      console.error("Failed to log export:", err);
    }
  };

  const isPro = subscription?.tier === "pro";
  const isFree = subscription?.tier === "free";

  // Get usage count for a specific template
  const getTemplateUsage = (templateType: string): number => {
    return subscription?.templateUsage?.[templateType] || 0;
  };

  return {
    subscription,
    loading,
    error,
    isPro,
    isFree,
    logExport,
    refreshStatus: fetchSubscriptionStatus,
    getTemplateUsage,
  };
}
