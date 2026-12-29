export type AdminAccess = "loading" | "login" | "denied" | "allowed";
export function adminAccessDecision(loading: boolean, user: { role?: string } | null): AdminAccess {
  if (loading) return "loading";
  if (!user) return "login";
  return user.role === "admin" ? "allowed" : "denied";
}
