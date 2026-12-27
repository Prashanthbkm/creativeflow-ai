# CreativeFlow AI — Product Engineering write-up

**Candidate:** Prashanth B K M | **Scope:** Image-first, private creative workspace

### Version 1 — implementation

Creative Agent with streamed snapshots, questions, one-step generation plan approval, conversation context and recovery; direct image generation and reference-based editing (six authorized model endpoints), file upload, camera capture, clipboard paste and drag-and-drop; browser-local conversation history, gallery, saved prompt recipes, preview and download/open actions; branded sign-in and logout with signed sessions, request validation and a visible server-instance request allowance.

### Version 2 — in priority order

1. Durable user history and media — recover work across devices and expired links.
2. Shared, persistent quotas and per-user isolation — make expensive workflows reliable and affordable.
3. Richer plan approval and recovery — give users control over multi-step tasks.
4. Secure general-purpose URL attachments — accept more reference sources.
5. Video, audio and 3D — expand only with authorized models and budget.
6. Multi-user collaboration — extend the private evaluation workspace to teams.

### Product problem and prioritization

A creator wants a usable visual, not a model dashboard. I focused the interface on one clear prompt composer, results in the same thread, and a path from generation to iteration. The separate Image Studio offers direct control over model and ratio while Creative Agent uses the fal Agent SDK for conversational planning and clarifications. A reference can be uploaded, attached from a fal media URL, or reused from an earlier output. The gallery helps users rediscover work without searching every conversation.

### Engineering decisions and trade-offs

I used Next.js and TypeScript to keep the UI and server APIs in one project. The server holds the fal key; the browser receives formatted response snapshots, not credentials. Streaming replaces previous snapshots to avoid duplicated text. The Agent can ask questions, return artifacts and resume a known response ID. Approval validates the server's current operation or plan, not client-provided claims; provider-side restrictions are still necessary. I chose local history and a single private evaluator login over a database and multi-user authentication to keep the scope small. Direct generation requests one image at a time. A local request-attempt counter helps reduce accidental repeat calls, but is not a distributed credit cap.

### Verification and learning

Local tests produced real FLUX Schnell images, including an Agent-generated coffee advertisement after cost approval, and demonstrated contextual follow-up and reference editing. The code has passed the production build, TypeScript, lint, eleven unit tests and production authentication smoke tests. Camera and attachment flows were reported working locally. Not every model has been live-tested; deployed acceptance remains necessary. The SDK is alpha: inspecting the exact response types, recovering interrupted streams and distinguishing operation-based approvals from plan approvals were important. I deliberately avoided substituting simulated output for a real provider result.

An image-only V1 follows GoStudio.ai's updated key restrictions. Video is not authorized. No personal purchase, deployment or repository publication is assumed.
