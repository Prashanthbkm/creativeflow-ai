// Authentication is open to every verified Google account. Expensive actions
// remain restricted while this deployment uses the employer's limited fal key.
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

export function hasLiveAccess(user: { evaluator: boolean; name: string }, allowedEmails = "") {
  if (user.evaluator) return true;
  const emails = allowedEmails.split(",").map(email => email.trim().toLowerCase()).filter(Boolean);
  return !!user.name && emails.includes(user.name.toLowerCase());
}
