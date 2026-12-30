// Authentication and generation are open to verified accounts, subject to server budgets.
export function isVerifiedGoogleAccount(user: {
  email?: string;
  email_confirmed_at?: string;
  app_metadata?: { provider?: string; providers?: string[] };
  identities?: { provider: string }[];
} | null | undefined) {
  return !!(user?.email && user.email_confirmed_at &&
    (user.identities?.some(i => i.provider === "google") ||
     user.app_metadata?.provider === "google" ||
     user.app_metadata?.providers?.includes("google")));
}

export function hasLiveAccess(user: { evaluator: boolean; name: string }) {
  return user.evaluator || Boolean(user.name.trim());
}
