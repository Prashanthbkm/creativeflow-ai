# CreativeFlow AI

An image-first creative workspace for GoStudio.ai's Product Engineering Intern assignment.

## Version 1 — implemented release candidate

- **Creative Agent:** real fal Agent SDK alpha integration with streamed response snapshots, conversation context, clarification forms, generation-plan review, and response recovery/cancellation. Live Agent access requires an appropriately scoped fal key.
- **Image Studio:** one real image per request using the four authorized text-to-image endpoints, with model, aspect ratio, and style controls.
- **Image editing:** upload a JPG/PNG/WebP reference up to 3 MB, take a camera photo, paste or drag an image, attach a fal-hosted HTTPS image URL, or reuse a generated image with an authorized editing model.
- **Media and history:** image cards, full-size preview, save/open links, local conversation history, and a gallery of earlier creations.
- **Saved skills:** reusable built-in and custom prompt recipes, stored locally. Loading a recipe is free; submission is explicit.
- **Request allowance:** visible server-side attempt counter shared by authenticated routes within one Node process.
- **Private evaluator access:** branded sign-in, signed HttpOnly session cookies, logout, server-only credentials, validated inputs, error messages, and an in-process request-attempt limit.
- **Responsive interface:** dark charcoal and warm gold, keyboard submission, reduced-motion support.

This code contains no simulated generation endpoint. Live provider calls are disabled by default. Local acceptance testing demonstrated real FLUX Schnell generation, an Agent-generated coffee advertisement after cost approval, contextual follow-up, and reference-image editing. Camera and attachment flows were reported working locally. The build, lint, TypeScript, unit tests and production login/disabled-mode smoke tests have passed. Not every authorized model has been live-tested; hosted acceptance and final responsive testing remain before submission.

## Version 2 — prioritized next steps

1. Durable, per-user history and media storage — creations survive devices, browser resets, and expiring provider URLs.
2. Durable budget controls and request ownership — prevent concurrent deployments or users from exhausting limited credits.
3. Additional Agent workflows and recovery — support richer plans, resumable jobs across devices, and more granular review.
4. Arbitrary public image URL ingestion with secure validation — expand accessible references beyond fal-hosted links.
5. Video, audio and 3D — only after the employer authorizes their models and cost.
6. Multi-user accounts and collaboration — support teams rather than a single private evaluator workspace.

## Quick start (Windows)

Prerequisites: Node.js **22.22 or newer** (the Agent SDK quickstart requires this), npm, Git, and a valid employer-authorized fal key. Do not buy personal credits for this assignment unless you choose to.

```powershell
npm ci
Copy-Item .env.example .env.local
code .env.local
```

Set the variables below. Use a newly rotated fal key if a key was inadvertently shared. Never put a real key or password into `.env.example`, the repository, a browser component, or the demo recording.

| Variable | Meaning |
|---|---|
| `FAL_KEY` | Employer-issued secret key (Agent preset / authorized model access). |
| `EVALUATOR_USERNAME` | Login ID shared privately with the recruiter. |
| `EVALUATOR_PASSWORD` | A strong unique password chosen by you. |
| `EVALUATOR_SESSION_SECRET` | A private random signing secret (at least 32 characters); generate with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and keep it server-side. |
| `ENABLE_IMAGE_GENERATION` | `true` enables real direct creation and editing. Default `false`. |
| `AGENT_MODE` | `live` enables the SDK workflow, subject to the next switch. Default `off`. |
| `FAL_AGENT_SCOPE_CONFIRMED` | `true` only after confirming the provider restricts this key to the six approved generation endpoints. |
| `MAX_GENERATIONS` | Positive integer, default 10. Counts direct image/edit attempts, new Agent turns and non-reject answers per running Node instance. Resuming or retrieving a response does not consume a new app request credit. Failed accepted attempts are not refunded. Not fal dollars. |

The Agent SDK's preferred model is a **preference**, not a permission boundary. The application asks for generation review, checks the pending operation or plan target and its revision when available, and allows approval only of an explicit authorized image endpoint (a single step for a plan). Unknown or multi-step plans are rejected by the app; the user can reject, request a simpler plan or use Image Studio. Provider-side key restrictions are required for autonomous tool execution. Do not treat the approval check or process-local limit as a hard spending cap.

Start the app:

```powershell
npm run dev
```

Open http://localhost:3000 (or the port shown by Next.js) and sign in on the CreativeFlow login page using the configured evaluator credentials. Choose Creative Agent, Image Studio, or Edit image. If a mode is disabled, the composer tells you rather than fabricating a result.

## Models

Only these six direct endpoints are allowed:

| Create | Edit |
|---|---|
| fal-ai/flux/schnell | google/nano-banana-2.1/edit |
| fal-ai/flux/dev | openai/gpt-image-2/edit |
| google/nano-banana-2.1 | |
| openai/gpt-image-2 | |

Model schemas come from the pinned SDK and published model API documentation. Nano Banana uses an aspect-ratio field; FLUX and GPT Image use width/height. GPT Image requests low quality to control credit use. Each direct generation requests one image. Media generation, Agent turns and uploads may consume the employer's account credits. Do not add unapproved model IDs.

## Architecture

- `src/app/page.tsx`: chat state, editor, history, gallery and response snapshots.
- `src/components`: media cards and SDK clarification/approval forms.
- `src/lib/agent-service.ts`: `agent.stream`, `responses.answer`, `responses.stream`, cancellation, plan check and response formatting.
- `src/app/api/agent/stream/route.ts`: Node backend emits newline-delimited JSON snapshots; browser replaces, rather than appends, streamed text.
- `src/lib/image-service.ts`: direct model-specific generation/edit parameters.
- `src/lib/reference.ts`: server validates upload signature and size; fal storage upload happens only on submission.
- `src/lib/chat-storage.ts`: localStorage metadata and media URLs; the secret is never stored in the browser.
- `src/proxy.ts`, `src/lib/auth.ts`, `src/lib/rate-limit.ts`: private evaluator login, cross-site check and bounded attempts.

One shared evaluator account is intentional. Browser history is local, not synced or encrypted; generated links may expire. Uploads go to fal storage and may persist for up to the requested seven-day lifetime. Avoid sensitive media. The app does not server-fetch arbitrary reference URLs. Result cards accept known fal media hosts. Disconnecting a stream stops local observation, not the provider job; use Resume or Cancel task when a response ID exists. Provider work can outlive a server timeout. No automatic paid retry is performed by the app.

## Verification (no fal credits)

```powershell
npm test
npm run typecheck
npm run lint
npm run build
npm run smoke
```

The smoke test starts the production server using temporary login credentials, a random signing secret, and empty fal credentials. It verifies login redirects, invalid credentials, valid sessions, tampered session rejection, logout, private routes, disabled provider calls, and cross-site rejection. Unit tests use mocked local stream fixtures, not provider responses. Visual login and responsive acceptance are checked in the actual browser.

### Live acceptance checklist (limited employer credits)

1. Confirm key validity, Agent permission and model scope. The employer's original key is valid until **2 January 2027**; ask for evaluation access to remain valid through the first week of January.
2. With live image and Agent access enabled, log in and send one simple request through **Creative Agent**: "Create one product photograph of a blue ceramic mug on a white background." If a plan appears, approve only the authorized one-step image plan. Capture the actual result.
3. Verify a clarification answer or a follow-up in the same Agent conversation; stop if the provider refuses or credit is low.
4. If budget permits, use Image Studio with FLUX Schnell, then use its output as an edit reference with one approved edit model. Do not claim models you haven't actually tested.
5. Refresh; check history, gallery, preview, save. Test on a mobile-width browser and check unauthorized access in incognito.
6. Verify README claims against observed results. If live access fails, record the real error, don't substitute demo images.

## Deployment and handoff

After local acceptance passes, create a repository without `.env.local`, then deploy the Next.js app to a host supporting Node.js, streaming responses, HTTPS and server-side environment variables. Configure the environment variables privately in the hosting dashboard. Vercel is one possible host; check its plan limits, function duration, upload limits, and pricing before using it. No paid hosting is assumed.

Use a strong evaluator password and signing secret over HTTPS. Sessions expire after 12 hours and logout clears the browser cookie; this stateless prototype does not implement a durable server-side revocation list. Login attempt limits are per running instance, not distributed. Invite only the evaluator; configure provider-side model scope and a real budget; a process-local counter is not a distributed cap and resets on restart. Multiple serverless instances can show different allowance values. The UI displays this limitation rather than claiming a real fal balance. Verify the production login and one real generation before sharing the live URL. Do not publish until the user authorizes it.

Updated submission requirements (deadline **31 December 2026**): repository/source, demo video link, live URL with login ID/password. Include the one-page write-up in this repository. Reply in the employer's original thread to careers@email.gostudio.ai; send login credentials privately, never the fal key.

## References

- [fal Agent SDK quickstart](https://fal.ai/docs/documentation/agent/sdk/quickstart)
- [fal Agent SDK responses](https://fal.ai/docs/documentation/agent/sdk/responses)
- [fal Agent SDK inputs](https://fal.ai/docs/documentation/agent/sdk/inputs)
- [fal Agent SDK media](https://fal.ai/docs/documentation/agent/sdk/media)

Pinned SDK: `@fal-ai/client@1.11.0-alpha.4`. The SDK is in alpha; inspect installed types when upgrading.
