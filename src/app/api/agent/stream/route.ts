import { streamCreativeAgent, resumeCreativeAgent } from "@/lib/agent-service";
import { studioConfig, fail, providerError } from "@/lib/server-config";
import { authorizeLive } from "@/lib/cloud";
import { ownsProvider, rememberProvider, reserve, release } from "@/lib/credits";
import { archiveSnapshot,archiveImage } from "@/lib/media-archive";
import { NextResponse } from "next/server";
import { parseReference, referenceUrl } from "@/lib/reference";
export const maxDuration = 120;

export async function POST(request: Request) {
  const user = await authorizeLive(request);
  if (user instanceof NextResponse) return user;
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
  try {
    if(action==="resume"&&!await ownsProvider(user,"response",responseId))return fail("Task not found.",404);
    if(action==="run"&&conversationId&&!await ownsProvider(user,"conversation",conversationId))return fail("Conversation not found.",404);
    if(action==="run"){
      const reservation=await reserve(user,"agent");
      if(!reservation.allowed)return fail(reservation.error!,429);
    }
  }catch{return fail("Unable to verify credits or task ownership.",503);}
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
        const url=action==="run"?await referenceUrl(reference,user):undefined;
        let referenceArchiveUrl:string|undefined;
        let referenceWarning=false;
        if(url&&user.cloud){
          try{referenceArchiveUrl=reference.url?.startsWith("/api/media/")?reference.url:await archiveImage(user,url,reference.file?.type||"image/jpeg");}
          catch{referenceWarning=true;}
        }
        const stream = action === "resume" ?
          resumeCreativeAgent(responseId, abort.signal) :
          streamCreativeAgent(prompt, conversationId, url, abort.signal);
        for await (const snapshot of stream) {
          if (abort.signal.aborted) break;
          await rememberProvider(user,"conversation",snapshot.conversationId);
          await rememberProvider(user,"response",snapshot.responseId);
          const data=await archiveSnapshot(user,snapshot);
          send({type: "snapshot", data:{...data,referenceArchiveUrl,archiveWarning:referenceWarning||data.archiveWarning}});
        }
        send({type: "done"});
      } catch (error) {
        const e = providerError(error);
        send({type: "error", status: e.status, error: e.message});
      } finally {
        if (action === "run") release(user);
        request.signal.removeEventListener("abort", stop);
        if (!abort.signal.aborted) controller.close();
      }
    },
    cancel() { stop(); },
  });
  return new Response(body, {headers: {"Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"}});
}
