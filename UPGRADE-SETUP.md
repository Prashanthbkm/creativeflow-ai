# Upgrade your existing Windows project — Cloud Studio
Keep the working deployment until this upgrade is tested. No real Stripe payments; do not buy provider credits.

## 1. Extract and merge without losing Git or secrets
Save the new ZIP in Downloads and run PowerShell:

```powershell
Expand-Archive -Path "$HOME\Downloads\creativeflow-cloud-studio.zip" -DestinationPath "D:\creativeflow-cloud-studio"
cd D:\creativeflow-v1
git status
# Preserve your existing repo and .env.local. Copy only the release source.
robocopy "D:\creativeflow-cloud-studio" "D:\creativeflow-v1" /E /XD node_modules .next .git .vercel /XF .env.local .env
# robocopy exit codes 0-7 are normally success; >=8 indicates a problem.
npm ci
code .env.local
```

Use the new .env.example as a reference; **do not overwrite that existing .env.local**. If using an empty project, copy .env.example to .env.local and add existing secret values manually.

## 2. Create a free Supabase project
Open https://supabase.com/dashboard, create a project in a nearby region, choose a strong database password and keep it private. Wait until the project is ready.

1. Open SQL Editor → New query.
2. Open local `supabase/schema.sql` in VS Code. Copy the full SQL into the editor and Run. Apply it to a fresh dedicated project (not a shared employer database).
3. Under Storage confirm that `creativeflow-private` exists and is private. Do not enable a public bucket or add public policies.
4. In Project Settings / Connect / API Keys, copy project URL, publishable key and server-side service-role (or compatible secret) key.
5. Add env values:
```dotenv
WORKSPACE_MODE=cloud
APP_ORIGIN=http://localhost:3000
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVER_ONLY_KEY
ALLOWED_GOOGLE_EMAILS=your-email@example.com
MAX_GENERATIONS=10
```
Do not share values in chat or Git. The cap applies to the entire workspace database, not per user.

Stop any old Next dev server with Ctrl+C, restart npm run dev. If port 3001 is used, change APP_ORIGIN and the redirect URL below to http://localhost:3001. Sign in using evaluator credentials to verify cloud history/credits first. With generation disabled, test saving a custom skill and brand kit. Refresh and confirm persistence. Initial wallet = 5 credits.

## 3. Google sign-in
1. In Google Cloud Console (https://console.cloud.google.com/), create/select a project. Configure OAuth consent screen (Google Auth Platform), external audience with your Google email as a test user if required. Basic profile/email scopes only.
2. Create OAuth Client ID → Web application.
3. In Supabase Authentication → Providers → Google, copy the provided callback URL (usually https://YOUR_PROJECT.supabase.co/auth/v1/callback).
4. Add **that Supabase callback** in Google's Authorized redirect URIs. Add your local and Vercel origins to authorized JavaScript origins if required by the console.
5. Copy Google's client ID and client secret into Supabase's Google provider settings. Enable and save. Never put Google client secret in app browser code.
6. Supabase Authentication → URL Configuration: set Site URL to live project origin; add exact redirect URLs:
   - http://localhost:3000/api/auth/callback
   - https://creativeflow-ai-lyart.vercel.app/api/auth/callback
7. Set Google Auth Platform Audience to External / In production for public sign-in, subject to Google verification requirements. ALLOWED_GOOGLE_EMAILS (comma separated) controls live generation and sandbox checkout only. Other verified Google users can explore and save skills/brand; they cannot consume the employer key.
8. Restart app. Use Continue with Google. Sign out; sign in with evaluator separately to check different histories and wallets. The original evaluator password remains supported for the company.

If Google approval/testing configuration blocks the account, use the evaluator login while troubleshooting.

## 4. Stripe test checkout (optional, no real money)
Stripe onboarding in India can be invite-only; use only an authorized sandbox/test account if available. Do not provide invented business data, use a different country, or purchase an account. If you cannot access Stripe, keep billing disabled and explain that the test integration is implemented but not connected.

1. Open https://dashboard.stripe.com/test. Obtain sk_test_... (secret test API key).
2. In Stripe test dashboard Workbench/Webhooks create an event destination for:
   https://creativeflow-ai-lyart.vercel.app/api/billing/webhook
   Select checkout.session.completed and checkout.session.async_payment_succeeded.
   For local testing, use Stripe CLI `stripe listen --forward-to localhost:3000/api/billing/webhook` and its separate signing secret.
3. Add `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` to env. The latter is the signing secret (whsec_...), not your API key.
4. Restart/redeploy. In Credits & billing choose Starter or Pro. Use Stripe's test card 4242 4242 4242 4242, any future expiry, any test CVC. Never use a real card.
5. Return and click Refresh until the verified webhook updates wallet. If webhook fails, inspect test event delivery and retry it. Replaying the same checkout session must not add credits twice. No real fal usage is required to demonstrate test checkout.
6. The global generation cap remains in force even with more test credits.

## 5. Validate real provider only when allowed
Copy your valid employer FAL_KEY privately. Enable ENABLE_IMAGE_GENERATION=true. Enable AGENT_MODE=live and FAL_AGENT_SCOPE_CONFIRMED=true **only** with confirmed scope. Use FLUX Schnell and one simple creative brief first. Try one agent workflow and approval if budget permits. Accepted attempts, including clarification and approval, cost one app credit each. Reject/resume/cancel do not incur an app credit. Verify archived media stays visible after reload and that another Google user cannot open its private media URL. Credits are illustrative, not fal dollars. Do not enable video models. Ask GoStudio for extension if the key expires January 2 before evaluation.

## 6. Tests and deployment
```powershell
npm test
npm run typecheck
npm run lint
npm run build
npm run smoke
git status --short
git check-ignore .env.local
git add .
git diff --cached --stat
git ls-files .env.local
git grep --cached -l -E 'fal_(sk|pk)_[a-zA-Z0-9]{16,}|sk_(test|live)_[a-zA-Z0-9]{16,}|whsec_[a-zA-Z0-9]{16,}'
```
The last two commands should produce no output with real keys. Test placeholder strings do not match. Do not push until secrets and changes are reviewed.

Set Vercel Production environment values (same keys as local, but APP_ORIGIN must be https://creativeflow-ai-lyart.vercel.app, webhook secret must match hosted destination). Node 24 or 22.22+. Keep primary evaluator credentials and restricted generation settings private. Redeploy after environment changes. Verify login, cloud history, agent approval, edit, wallet and (if available) Stripe test payment on the deployed URL. Keep the previous working deployment available until tests pass.

```powershell
git commit -m "Add cloud workspace, guided creative skills and test credit wallet"
git push origin main
```

Finally update actual test status in README / ASSIGNMENT, record 3–5 minute demo, reply to original company thread by 31 December 2026 with repo link, live link, demo link and evaluator credentials (not any service key).
