import "server-only";
import { createFalClient } from "@fal-ai/client";
import { photographicPrompt } from "./creative-brief";
import { ASPECT_RATIOS } from "./models";
import { validateImageSettings } from "./policy";

export type ImageSettings = {prompt: string; model: string; aspectRatio: string; style?: string};

export async function generateImage(settings: ImageSettings, reference?: string) {
  validateImageSettings(settings, Boolean(reference));
  const {model, aspectRatio, style} = settings;
  const ratio = ASPECT_RATIOS.find(item => item.id === aspectRatio)!;
  const image_size = {width: ratio.width, height: ratio.height};
  const prompt = photographicPrompt(settings.prompt.trim() + (style ? ". Visual style: " + style + "." : ""),style);
  const fal = createFalClient({credentials: process.env.FAL_KEY});
  const startedAt = Date.now();
  const common = {prompt, num_images: 1};
  const result = await (async () => {
    switch (model) {
      case "fal-ai/flux/schnell":
        return fal.subscribe(model, {input: {...common, image_size, num_inference_steps: 4}});
      case "fal-ai/flux/dev":
        return fal.subscribe(model, {input: {...common, image_size, num_inference_steps: 28}});
      case "google/nano-banana-2.1":
        return fal.subscribe(model, {input: {...common, aspect_ratio: aspectRatio, output_format: "jpeg"}});
      case "openai/gpt-image-2":
        return fal.subscribe(model, {input: {...common, image_size, quality: "low", output_format: "jpeg"}});
      case "google/nano-banana-2.1/edit":
        return fal.subscribe(model, {input: {...common, image_urls: [reference!], aspect_ratio: aspectRatio, output_format: "jpeg"}});
      case "openai/gpt-image-2/edit":
        return fal.subscribe(model, {input: {...common, image_urls: [reference!], image_size, quality: "low", output_format: "jpeg"}});
      default: throw new Error("Unsupported model.");
    }
  })();
  const data = result.data as {images?: {url: string; width?: number; height?: number; content_type?: string}[]; seed?: number};
  if (!data.images?.length) throw new Error("Provider returned no images.");
  return {
    success: true, model, prompt, aspectRatio, duration: Date.now() - startedAt,
    images: data.images, seed: data.seed, createdAt: new Date().toISOString(),
  };
}
