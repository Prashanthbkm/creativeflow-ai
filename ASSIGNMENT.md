# CreativeFlow AI — Product engineering write-up
**Candidate:** Prashanth B K M · **Scope:** image-first creative SaaS prototype with public sign-in and limited live generation

### Version 1
Conversational fal Agent with streamed results, clarification, a one-step generation approval and resume; direct image creation/editing using the six authorized image models; camera/upload/paste/drop/fal reference support; guided, reusable creative skills, brand kit, realistic photography direction, before/after for direct edits; Supabase per-user history, private media archive, Google OAuth and evaluator access; atomic test-credit wallet, shared attempt budget and optional Stripe sandbox checkout.

### Version 2
1. Server-owned durable generation jobs and archive reconciliation — preserve work even if the browser disconnects.
2. Per-model monetary reservations, cancellation/refund reconciliation — align app credits with real costs.
3. Independent production budgets, real billing and team collaboration with a separate production key — avoid using limited employer access as a public service.
4. Secure arbitrary URL references and richer creative workflows — simplify repeat creative work.
5. Video/audio/3D — only after appropriate model access and budget.

### User problem and decisions
Creators need a usable visual, not a dashboard of AI models. The core flow remains prompt → agent plan → approval → result. A fast direct studio supports users who know what they want. Rather than copying generic chat products, the guided briefs turn specific jobs such as product photography, commercial catalog refinement and campaign direction into editable prompts; reusable brand guidelines help users maintain visual consistency. A private gallery makes iteration easier.

I chose Next.js and TypeScript to keep server APIs and UI in one codebase. The fal key stays on the server, and the SDK handles conversation and generation planning. Supabase stores account-scoped work and archives media rather than depending solely on expiring links. Postgres performs atomic debit and a shared request cap so test buyers cannot inflate provider usage. Stripe test checkout uses server-set prices, verified webhooks and a unique checkout-session ledger key; it never accepts live payments. Provider restrictions remain necessary and the cap measures attempts, not dollars. The company confirmed image-only V1 is acceptable.

### Learning and verification
The first version produced real fal images, including an agent-approved coffee advertisement and reference editing. The cloud upgrade includes automated tests for the actual PostgreSQL schema, account permission boundaries, credit depletion, duplicate checkout, stream handling and model policy. Supabase/Google/Stripe require account setup and live acceptance before claiming end-to-end success. Local mode remains an intentional evaluator-only fallback. In production I would add resilient job persistence, actual cost reconciliation and independent production budgets with separate authorized billing. I learned to treat provider preferences, client balances and successful redirect pages as untrusted rather than authorization.
