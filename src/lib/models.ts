
export const IMAGE_MODELS = [
  {
    id: "fal-ai/flux/schnell",
    name: "FLUX Schnell",
    description: "Fast creative exploration",
  },
  {
    id: "fal-ai/flux/dev",
    name: "FLUX Dev",
    description: "Detailed visual generation",
  },
  {
    id: "google/nano-banana-2.1",
    name: "Nano Banana 2.1",
    description: "Creative image generation",
  },
  {
    id: "openai/gpt-image-2",
    name: "GPT Image 2",
    description: "Advanced image generation",
  },
] as const;

export const EDIT_MODELS = [
  {
    id: "google/nano-banana-2.1/edit",
    name: "Nano Banana Edit",
  },
  {
    id: "openai/gpt-image-2/edit",
    name: "GPT Image Edit",
  },
] as const;

export const ASPECT_RATIOS = [
  { id: "1:1", label: "Square", width: 1024, height: 1024 },
  { id: "16:9", label: "Landscape", width: 1280, height: 720 },
  { id: "9:16", label: "Portrait", width: 720, height: 1280 },
  { id: "4:3", label: "Classic", width: 1024, height: 768 },
  { id: "3:4", label: "Vertical", width: 768, height: 1024 },
] as const;

export const CREATIVE_STYLES = [
  "Photorealistic",
  "Cinematic",
  "Minimalist",
  "Luxury",
  "Digital Art",
  "Anime",
  "Product Photography",
  "Editorial",
] as const;

export const DEFAULT_MODEL = "fal-ai/flux/schnell";
