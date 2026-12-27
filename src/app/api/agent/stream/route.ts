import { streamCreativeAgent, resumeCreativeAgent } from "@/lib/agent-service";
import { guard, studioConfig, fail, providerError } from "@/lib/server-config";
import { reserveGeneration, releaseGeneration } from "@/lib/rate-limit";
import { parseReference, referenceUrl } from "@/lib/reference";
export const maxDuration = 120;

export async function POST(request: Request) {
  const rejected = guard(request);
  if (rejected) return rejected;
  if (!studioConfig().agentEnabled) return fail("Live Agent access is not configured. Ask the workspace owner to enable it.", 503);
  let form: FormData;
  try { form = await request.formData(); } catch { return fail("Invalid request format."); }
  const action = form.get("action") || "run";
  const prompt = String(form.get("prompt") ?? "").trim();
  const conversationId = String(form.get("conversationId") ?? "") || undefined;
  const responseId = String(form.get("responseId") ?? "");
  if (action !== "run" && action !== "resume") return fail("Unsupported action.");
  if (action === "run" && (!prompt || prompt.length > 5000)) return fail("Enter a valid prompt.");
  if (action === "resume" && !responseId) return fail("Response ID is required.");
  if (responseId.length > 200 || (conversationId?.length ?? 0) > 200) return fail("Invalid identifier.");
  let reference;
  try { reference = await parseReference(form); } catch (error) { return fail(error instanceof Error ? error.message : "Invalid reference."); }
  if (action === "run") {
    const reservation = reserveGeneration();
    if (!reservation.allowed) return fail(reservation.error!, 429);
  }
  const encoder = new TextEncoder();
  const abort = new AbortController();
  const stop = () => abort.abort();
  request.signal.addEventListener("abort", stop, {once: true});
  if (request.signal.aborted) stop();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: unknown) => {
        if (!abort.signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      try {
        send({type: "start", mode: "live"});
        const stream = action === "resume" ?
          resumeCreativeAgent(responseId, abort.signal) :
          streamCreativeAgent(prompt, conversationId, await referenceUrl(reference), abort.signal);
        for await (const snapshot of stream) {
          if (abort.signal.aborted) break;
          send({type: "snapshot", data: snapshot});
        }
        send({type: "done"});
      } catch (error) {
        const e = providerError(error);
        send({type: "error", status: e.status, error: e.message});
      } finally {
        if (action === "run") releaseGeneration();
        request.signal.removeEventListener("abort", stop);
        if (!abort.signal.aborted) controller.close();
      }
    },
    cancel() { stop(); },
  });
  return new Response(body, {headers: {"Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"}});
}
