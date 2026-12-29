import { streamAgent } from "./stream-client";
import type { AgentAnswer, AgentInputRequest } from "@fal-ai/client";
import type { MediaArtifact } from "@/components/media/MediaCard";

export type AgentResult = {
  success: boolean; responseId?: string; conversationId?: string; status?: string; phase?: string;
  outputText?: string; artifacts?: MediaArtifact[]; pendingInputs?: AgentInputRequest[];
  operations?: {id: string; name: string; status: string; progress?: {completed: number; total?: number; message?: string}}[];
  plans?: {id: string; revision: number; title?: string; steps: {id: string; label: string; endpoint_id?: string; detail?: string}[]}[];
  error?: string | null; archiveWarning?:boolean; referenceArchiveUrl?:string;
};
export type Reference = {file?: File; url?: string};
export function makeForm(fields: Record<string, string | undefined>, reference?: Reference) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) if (value) body.append(key, value);
  if (reference?.file) body.append("file", reference.file);
  if (reference?.url) body.append("referenceUrl", reference.url);
  return body;
}
export async function readResult(response: Response) {
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "Request failed. Check the evaluator login and try again.");
  return data;
}
export async function observeAgent(fields: Record<string, string | undefined>, onSnapshot: (result: AgentResult) => void, reference?: Reference, signal?: AbortSignal) {
  let latest: AgentResult | undefined;
  await streamAgent(makeForm(fields, reference), event => {
    if (event.type === "snapshot") {
      latest = event.data as AgentResult;
      onSnapshot(latest);
    }
  }, signal);
  if (!latest) throw new Error("No agent response was received.");
  return latest;
}
export async function answerAgent(responseId: string, inputRequestId: string, answer: AgentAnswer, onSnapshot: (result: AgentResult) => void, signal?: AbortSignal) {
  const result: AgentResult = await readResult(await fetch("/api/agent", {
    method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({action: "answer", responseId, inputRequestId, answer}),
  }));
  onSnapshot(result);
  if (result.success && result.phase !== "finished" && result.phase !== "waiting_for_input")
    return observeAgent({action: "resume", responseId}, onSnapshot, undefined, signal);
  return result;
}
export async function cancelAgent(responseId: string): Promise<AgentResult> {
  return readResult(await fetch("/api/agent", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({action: "cancel", responseId})}));
}
