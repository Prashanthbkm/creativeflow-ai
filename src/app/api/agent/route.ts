import { NextResponse } from "next/server";
import { answerCreativeAgent, retrieveCreativeAgent, cancelCreativeAgent } from "@/lib/agent-service";
import { studioConfig, fail, providerError } from "@/lib/server-config";
import { authorizeLive } from "@/lib/cloud";
import { ownsProvider, reserve, release } from "@/lib/credits";
import { archiveSnapshot } from "@/lib/media-archive";
import type { AgentAnswer } from "@fal-ai/client";

export const maxDuration = 120;

function validAnswer(value: unknown): value is AgentAnswer {
  if (!value || typeof value !== "object" || !("kind" in value)) return false;
  if (value.kind === "approval") return "decision" in value && ["approve", "reject"].includes(String(value.decision));
  if (value.kind !== "answers" || !("answers" in value) || !Array.isArray(value.answers)) return false;
  return value.answers.length > 0 && value.answers.length <= 20 && value.answers.every(item =>
    item && typeof item.question_id === "string" && item.question_id.length <= 200 &&
    Array.isArray(item.selected_option_ids) && item.selected_option_ids.length <= 20 &&
    item.selected_option_ids.every((id: unknown) => typeof id === "string" && id.length <= 200) &&
    (item.text === undefined || typeof item.text === "string" && item.text.length <= 2000));
}
export async function POST(request: Request) {
  const user = await authorizeLive(request);
  if (user instanceof NextResponse) return user;
  if (!studioConfig().agentEnabled) return fail("Live Agent access is not configured.", 503);
  let body;
  try { body = await request.json(); } catch { return fail("Invalid JSON."); }
  if (!body || typeof body.responseId !== "string" || !body.responseId || body.responseId.length > 200) return fail("Response ID required.");
  let reserved = false;
  try {
    if (!await ownsProvider(user,"response",body.responseId)) return fail("Task not found.",404);
    if (body.action === "retrieve") return NextResponse.json(await archiveSnapshot(user,await retrieveCreativeAgent(body.responseId)));
    if (body.action === "cancel") return NextResponse.json(await archiveSnapshot(user,await cancelCreativeAgent(body.responseId)));
    if (body.action !== "answer" || typeof body.inputRequestId !== "string" || !validAnswer(body.answer)) return fail("Invalid answer request.");
    // Rejecting a plan does not consume a generation attempt; other submissions may resume paid work.
    if (!(body.answer.kind === "approval" && body.answer.decision === "reject")) {
      const reservation = await reserve(user, body.answer.kind==="approval"?"approve":"clarify");
      if (!reservation.allowed) return fail(reservation.error!, 429);
      reserved = true;
    }
    try {
      return NextResponse.json(await archiveSnapshot(user,await answerCreativeAgent(body.responseId, body.inputRequestId, body.answer)));
    } catch (error) {
      if (error instanceof Error && ["This question", "Invalid approval", "Only a single", "Answer each"].some(prefix => error.message.startsWith(prefix))) return fail(error.message, 409);
      throw error;
    }
  } catch (error) {
    const e = providerError(error);
    return fail(e.message, e.status);
  } finally { if (reserved) release(user); }
}
