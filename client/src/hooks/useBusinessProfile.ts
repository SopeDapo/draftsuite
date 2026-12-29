import { useCallback, useEffect, useState } from "react";
import type { BusinessProfileData } from "@/lib/businessProfilePrefill";

export function useBusinessProfile() {
  const [profile, setProfile] = useState<BusinessProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/business-profile", { credentials: "include" });
      if (!response.ok) throw new Error("Failed to load business profile");
      setProfile(await response.json());
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const save = useCallback(async (values: BusinessProfileData) => {
    const response = await fetch("/api/business-profile", { method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(values) });
    if (!response.ok) throw new Error("Failed to save business profile");
    const saved = await response.json(); setProfile(saved); return saved;
  }, []);
  return { profile, loading, save, reload: load };
}
