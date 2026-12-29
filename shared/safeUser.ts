/** Public user contract. Never spread a database/authentication object into a response. */
export type SafeUser = {
  id: string;
  email?: string;
  displayName?: string | null;
  avatar?: string | null;
  subscriptionTier?: string;
  subscriptionStatus?: string;
  role?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export function safeUser(user: Record<string, any>): SafeUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatar: user.avatar,
    subscriptionTier: user.subscriptionTier,
    subscriptionStatus: user.subscriptionStatus,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
