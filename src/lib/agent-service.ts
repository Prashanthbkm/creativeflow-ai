import "server-only";
import type { AgentAnswer, AgentRequest, AgentResponseView, AgentPlanBlock } from "@fal-ai/client";
import { agent } from "./fal-agent";
import { safeApproval } from "./policy";

export function formatAgentResponse(response: AgentResponseView) {
  const plans = response.output.flatMap(item => item.type === "message" ?
    item.content.filter((block): block is AgentPlanBlock => block.type === "fal.block" && block.kind === "plan") : []);
  return {
    success: !["failed", "cancelled", "incomplete"].includes(response.status),
    mode: "live" as const, responseId: response.id, status: response.status,
    phase: response.fal.phase, conversationId: response.fal.conversation_id,
    sequenceNumber: response.fal.sequence_number,
    outputText: response.output_text,
    artifacts: response.artifacts.filter(artifact => artifact.media_type === "image" ||
      artifact.files?.some(file => file.mime_type.startsWith("image/"))).map(artifact => ({
      id: artifact.id, files: artifact.files?.filter(file => file.mime_type.startsWith("image/")),
    })),
    pendingInputs: response.pending_inputs,
    plans: plans.map(plan => ({id: plan.id, revision: plan.revision, steps: plan.data.steps, title: plan.data.title})),
    operations: response.output.filter(item => item.type === "fal.operation").map(item =>
      ({id: item.id, name: item.name, status: item.status, progress: item.progress})),
    error: response.error?.message ?? null,
  };
}
export async function* streamCreativeAgent(prompt: string, conversationId?: string, reference?: string, signal?: AbortSignal) {
  const input: AgentRequest["input"] = reference ?
    [{role: "user", content: [{type: "input_text", text: prompt}, {type: "input_image", image_url: reference}]}] : prompt;
  const request: AgentRequest = {
    input, ...(conversationId ? {conversation: conversationId} : {}),
    fal: {on_ambiguity: "ask", generation_settings_overrides: {
      reviewBeforeGenerating: true,
      preferredModels: {"text-to-image": "fal-ai/flux/schnell"},
    }},
  };
  for await (const response of agent.stream(request, {signal, timeoutMs: 105000})) yield formatAgentResponse(response);
}
export async function* resumeCreativeAgent(responseId: string, signal?: AbortSignal) {
  for await (const response of agent.responses.stream(responseId, {signal, timeoutMs: 105000})) yield formatAgentResponse(response);
}
export async function answerCreativeAgent(responseId: string, inputRequestId: string, answer: AgentAnswer) {
  const current = await agent.responses.retrieve(responseId);
  const pending = current.pending_inputs.find(input => input.id === inputRequestId && input.status === "pending");
  if (!pending) throw new Error("This question is no longer pending. Refresh the response.");
  if (pending.kind === "approval") {
    if (answer.kind !== "approval" || !pending.accepted_answers.includes(answer.decision)) throw new Error("Invalid approval.");
    if (answer.decision === "approve") {
      const operation = current.output.find(
        item =>
          item.type === "fal.operation" &&
          item.id === pending.target.item_id
      );

      if (operation?.type === "fal.operation") {
        if (
          operation.status !== "queued" ||
          !safeApproval([{ endpoint_id: operation.name }]) ||
          (operation.revision !== undefined &&
            operation.revision !== pending.target.revision)
        ) {
          throw new Error(
            "Only a single explicitly approved image-model step is permitted."
          );
        }
      } else {
        const plan = await agent.plans.retrieve(
          pending.target.item_id,
          { conversation: current.fal.conversation_id }
        );

        if (
          plan.revision !== pending.target.revision ||
          !safeApproval(plan.data.steps)
        ) {
          throw new Error(
            "Only a single explicitly approved image-model step is permitted."
          );
        }
      }
    }
  } else {
    if (answer.kind !== "answers" || answer.answers.length !== pending.questions.length ||
        new Set(answer.answers.map(a => a.question_id)).size !== pending.questions.length ||
        !pending.questions.every(question => {
          const a = answer.answers.find(item => item.question_id === question.id);
          return a && a.selected_option_ids.every(id => question.options.some(o => o.id === id)) &&
            (question.multiple || a.selected_option_ids.length <= 1) &&
            (!a.text || question.allow_text) && (a.selected_option_ids.length || a.text?.trim());
        })) throw new Error("Answer each of the agent's current questions.");
  }
  return formatAgentResponse(await agent.responses.answer(responseId, {input_request_id: inputRequestId, answer}));
}
export async function retrieveCreativeAgent(id: string) { return formatAgentResponse(await agent.responses.retrieve(id)); }
export async function cancelCreativeAgent(id: string) { return formatAgentResponse(await agent.responses.cancel(id)); }

