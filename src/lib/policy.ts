import { IMAGE_MODELS, EDIT_MODELS, ASPECT_RATIOS, CREATIVE_STYLES } from "./models";

export const MAX_REFERENCE_BYTES = 3 * 1024 * 1024;
export const allowedModels = [...IMAGE_MODELS, ...EDIT_MODELS].map(model => model.id);
export function isAllowedModel(value: unknown): boolean {
  return typeof value === "string" && allowedModels.some(id => id === value);
}
export function isFalImageUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 4096) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      (url.hostname === "fal.media" || url.hostname.endsWith(".fal.media") ||
       url.hostname === "falcdn.net" || url.hostname.endsWith(".falcdn.net"));
  } catch { return false; }
}
export function validateImageSettings(input: { prompt: string; model: string; aspectRatio: string; style?: string }, editing: boolean) {
  if (!input.prompt.trim() || input.prompt.length > 5000) throw new Error("Enter a prompt between 1 and 5000 characters.");
  const models = editing ? EDIT_MODELS : IMAGE_MODELS;
  if (!models.some(model => model.id === input.model)) throw new Error("Choose an approved model for this task.");
  if (!ASPECT_RATIOS.some(ratio => ratio.id === input.aspectRatio)) throw new Error("Choose a supported aspect ratio.");
  if (input.style && !CREATIVE_STYLES.some(style => style === input.style)) throw new Error("Choose a supported visual style.");
}
export function safeApproval(steps: unknown): boolean {
  // A preference is not a security boundary. Approve only a single explicit approved endpoint.
  return Array.isArray(steps) && steps.length === 1 && steps.every(step =>
    step && typeof step === "object" && isAllowedModel(step.endpoint_id));
}

export function isReferenceUrl(value:unknown):value is string {return isFalImageUrl(value)||(typeof value==="string"&&/^\/api\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value));}
