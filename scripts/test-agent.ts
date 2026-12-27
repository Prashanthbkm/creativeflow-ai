// Opt-in paid-provider test. The default action is a reviewed image request.
import { createFalClient } from "@fal-ai/client";
async function main() {
  if (process.env.AGENT_MODE !== "live" || process.env.FAL_AGENT_SCOPE_CONFIRMED !== "true" || !process.env.FAL_KEY) {
    throw new Error("Enable live Agent access for an employer-authorized key before running this paid API test.");
  }
  const agent = createFalClient({credentials: process.env.FAL_KEY}).agent;
  const response = await agent.run({
    input:"Create one product photo of a blue ceramic mug on a white backdrop.",
    fal:{on_ambiguity:"ask",generation_settings_overrides:{reviewBeforeGenerating:true,preferredModels:{"text-to-image":"fal-ai/flux/schnell"}}},
  });
  console.log(JSON.stringify({status:response.status,phase:response.fal.phase,responseId:response.id,text:response.output_text,artifacts:response.artifacts.map(a=>({id:a.id,files:a.files})),pendingInputs:response.pending_inputs},null,2));
  if(response.status==="failed"||response.status==="incomplete")process.exitCode=1;
}
main().catch(()=>{console.error("Agent request failed. Check the key scope, credits, and expiry.");process.exitCode=1;});
