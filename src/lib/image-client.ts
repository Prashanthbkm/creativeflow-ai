import { makeForm, readResult, type Reference } from "./agent-client";
export type GeneratedImage = {url: string; width?: number; height?: number; content_type?: string};
export type GenerateImageResult = {
  success: boolean; model: string; prompt: string; aspectRatio: string; duration: number;
  images: GeneratedImage[]; remaining?: number; beforeUrl?:string; archiveWarning?:boolean;
};
export async function requestImageGeneration(input: {prompt: string; model: string; aspectRatio: string; style?: string}, reference?: Reference): Promise<GenerateImageResult> {
  return readResult(await fetch("/api/generate", {method: "POST", body: makeForm(input, reference)}));
}
