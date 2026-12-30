# CreativeFlow AI — Cloud Studio

Image-first creative agent and guided campaign workspace built for GoStudio.ai's Product Engineering assignment.

## Version 1 — implemented in this release candidate
- **Creative Agent** — actual fal Agent SDK alpha: streaming snapshots, context, questions, single-step model approval, cancel and resume. Server-side API access only.
- **Image Studio and Edit** — six employer-authorized models, aspect ratio and style, file/camera/paste/drop/fal URL references, generated image reuse, preview and download. Photographic styles add explicit optical/material/lighting direction; arbitrary art prompts are not forced into realism.
- **Creative skills** — eight task-oriented workflows with guided briefs (product, audience, placement, light, constraints), editable generated prompts and reusable personal recipes. Brand kit can be applied to prompts.
- **Cloud workspace (requires setup)** — Supabase PostgreSQL per-user projects, skills, brand kit, provider-task ownership and private Storage for generated/reference media. Authenticated media URLs and before/after comparison for direct edits. Public Google OAuth for verified accounts; evaluator username/password remains supported. Live generation and sandbox checkout use a separate server-side allowlist.
- **Usage credits (requires setup)** — five initial credits, atomic server-side debit and persistent shared attempt cap across users/instances. Read/reject/cancel are free; new agent turns, clarifications, approvals and direct image attempts consume one credit. Accepted failed attempts are not automatically refunded because a provider may still charge.
- **Stripe sandbox (optional setup)** — one-time test packs, server-defined price, Stripe-hosted checkout, signed paid-session webhooks and idempotent ledger credit. No real payment. Test purchases do not increase the shared provider-attempt cap.
- **Private evaluation** — server-only secrets, origin checks, per-user verified ownership, no live payments or unrestricted provider use. Public sign-in supports exploration and creative planning. Local evaluator-only mode is retained for quick setup and offline tests.

## Version 2 — next, in priority order
1. Server-owned write-ahead conversation persistence with versioning, background archival/reconciliation, multi-device conflict resolution and account deletion — robust long-running workflows.
2. Actual provider-cost reservations/refunds, independent per-model quotas, rate/cost limits and reconciliation — stronger cost controls than counting requests.
3. Public live generation, verified real billing and team collaboration with a separately authorized production key — not appropriate for this limited evaluator key.
4. Secure arbitrary URL ingestion and richer reference management — more convenient creative inputs.
5. Video, audio and 3D — only when explicitly authorized by the employer/provider.
6. More guided creative workflows, asset organization and analytics — improve repeated campaign work.

## Quick start (Windows)

Use Node.js **22.22 or newer** (24 LTS recommended). The original upload used 22.15; update if necessary. Install dependencies and configure the environment:

```powershell
npm ci
Copy-Item .env.example .env.local
code .env.local
npm run dev
```

Do not overwrite an existing .env.local if it already has secrets. See [UPGRADE-SETUP.md](UPGRADE-SETUP.md) for precise upgrade, Supabase, Google OAuth, Stripe and deployment steps. Start with WORKSPACE_MODE=local if cloud keys are not configured. Use the same exact site origin as the running app.

| Environment variable | Purpose |
|---|---|
| WORKSPACE_MODE | local or cloud; cloud is explicit and fails closed if configuration is missing |
| APP_ORIGIN | Exact origin for OAuth and Stripe returns |
| FAL_KEY | Server-side employer-authorized key. Rotate any exposed key; verify expiry through evaluation. |
| ENABLE_IMAGE_GENERATION | true enables direct image/edit calls |
| AGENT_MODE | live enables Agent only with the next setting |
| FAL_AGENT_SCOPE_CONFIRMED | true only after confirming provider restriction to the six authorized image endpoints |
| MAX_GENERATIONS | shared lifetime attempts in cloud, per-process attempts in local; not a dollar limit |
| EVALUATOR_USERNAME / EVALUATOR_PASSWORD | Private evaluator access (share only with hiring team) |
| EVALUATOR_SESSION_SECRET | Unique random 32-byte hex signing secret |
| SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY | Supabase URL and publishable or legacy anon key |
| SUPABASE_SERVICE_ROLE_KEY | Server-only privileged key; no browser exposure |
| ALLOWED_GOOGLE_EMAILS | Comma-separated Google emails permitted to generate or test checkout; others may explore |
| STRIPE_SECRET_KEY | sk_test_ only; optional |
| STRIPE_WEBHOOK_SECRET | whsec_ from dedicated test webhook; optional |

## Architecture

```mermaid
flowchart TD
  A[Next.js React workspace] --> B[Verified evaluator or Supabase Google session]
  B --> C[Server routes]
  C --> D[Postgres atomic wallet + shared cap]
  D --> E[fal Agent SDK / allowlisted image APIs]
  E --> F[Private Supabase media archive]
  C --> G[Per-user projects, skills, brand]
  A --> H[Stripe test Checkout]
  H --> I[Signed webhook]
  I --> J[Idempotent Postgres credit ledger]
  J --> D
```

All direct generation uses precisely these six endpoints: fal-ai/flux/schnell, fal-ai/flux/dev, google/nano-banana-2.1, openai/gpt-image-2, google/nano-banana-2.1/edit, openai/gpt-image-2/edit. The agent preferred model is not a security boundary; provider key restrictions must be confirmed. Approval resolves the actual pending operation or plan and validates its endpoint. No simulation is passed off as AI output.

### Data and security
The supplied schema uses server-owned tables with RLS enabled, no client grants, and a private bucket. Server routes validate the Supabase user via getUser, or the signed evaluator cookie, then scope queries to that identity. Evaluator access uses one reserved shared workspace identity; Google users have separate identities. A trusted service role can bypass RLS, so server query scoping is essential. Provider response/conversation ID mappings are separate from user-editable history. Media is fetched only from known HTTPS fal hosts, then archived under the owner. A same-origin UUID media route checks ownership. If an archive fails, the app keeps the original provider URL and displays a warning.

The shared budget is a count of accepted potentially costly requests, not a guarantee of maximum fal spend. It does not reset on server restarts in cloud mode, and Stripe top-ups affect only a user wallet. Test Stripe packs are illustrative and deliberately not real billing. Public Google sign-in is supported for exploration; unrestricted provider use is not supported. Local mode is a single-user fallback, not scalable shared credit enforcement.

Cloud history is asynchronously saved from browser snapshots; a very fast reload or failed save can lose recent updates. Last write wins across tabs. A history delete removes that project, not all archived assets; delete assets/accounts from the dedicated Supabase dashboard if needed. Old browser-local history is not automatically uploaded to cloud (prevent accidental cross-account disclosure). Older fal IDs cannot be used in cloud mode unless obtained in that cloud workspace.

## Verification

```powershell
npm test
npm run typecheck
npm run lint
npm run build
npm run smoke
```

The 17 automated tests cover public login vs. live-generation entitlement, endpoint restrictions, streaming, prompt construction, media paths, checkout amount/status rules, real PostgreSQL schema logic via PGlite, RLS privilege denial, tampered webhook signatures, atomic credit accounting, wallet isolation, duplicate payment idempotency and shared cap. The smoke test starts the production app with temporary evaluator credentials and disabled fal access. No external generation or billing is called in automated tests. A local Chromium check also exercised evaluator login, guided brief, brand save/reload and mobile layout.

Previous version was tested with real fal image generation, agent approval and image editing. This upgrade preserves those paths but requires user-owned Supabase configuration, Google OAuth settings, optional Stripe test credentials and a valid restricted fal key for complete hosted end-to-end verification. Record only actual successful live tests; see [DEMO-CHECKLIST.md](DEMO-CHECKLIST.md).

## References
- [fal Agent SDK](https://fal.ai/docs/documentation/agent/sdk/quickstart)
- [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- [Google OAuth](https://supabase.com/docs/guides/auth/social-login/auth-google)
- [Stripe Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment)
