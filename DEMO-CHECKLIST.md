# Demo and submission
Do not show any private credentials or claim untested integrations have succeeded.

## 3–5 minute recording
- 0:00 — Login and workspace; explain evaluator identity and public Google sign-in if configured.
- 0:30 — Guided Product Hero Lab brief; show brand kit, photographic direction and editable prompt.
- 1:15 — Actual Agent request, clarification/plan approval, progress and output; show a previous verified output if a generation takes too long. Distinguish the direct image studio.
- 2:30 — Reopen cloud history, preview, download, before/after reference edit if tested.
- 3:15 — Show credit decrement and shared cap. If Stripe sandbox configured, use test card and show verified webhook top-up; label sandbox.
- 4:15 — Trade-offs, no public billing, image-only due to employer key; V2 roadmap.

## Acceptance checks
- [ ] Apply Supabase SQL, confirm private bucket, original evaluator login.
- [ ] Google login with a new non-allowlisted account; preview access granted, live generation and checkout denied server-side; evaluator login; sign-out; cross-user history/media/response-ID isolation.
- [ ] Cloud history and saved skills survive reload; brand kit applies; archived output stays accessible.
- [ ] Actual agent-created image and approval with restricted key.
- [ ] Direct generation or one edit if budget permits; camera/upload as permitted.
- [ ] Test wallet depletion and rejection/resume; Stripe authenticated checkout and duplicate signed webhook if configured.
- [ ] Validate desktop/mobile; test failure states with provider disabled.
- [ ] npm test, typecheck, lint, build, smoke pass.
- [ ] Secret scan; verify repository/source opens, live HTTPS evaluator access, demo link.
- [ ] Update docs with real test results; reply to original thread by 31 Dec 2026.
- [ ] Verify fal key works through evaluation; company originally specified Jan 2 expiry.
