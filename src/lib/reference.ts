import "server-only";
import type { Identity } from "./cloud";
import { loadMedia } from "./media-archive";
import { createFalClient } from "@fal-ai/client";
import { isReferenceUrl, MAX_REFERENCE_BYTES } from "./policy";

export async function parseReference(form: FormData) {
  const url = form.get("referenceUrl");
  const file = form.get("file");
  if (url && file) throw new Error("Choose one reference image.");
  if (url) {
    if (!isReferenceUrl(url)) throw new Error("Use a fal-hosted image URL, or upload an image.");
    return {url};
  }
  if (!file) return {};
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_REFERENCE_BYTES) throw new Error("Upload an image smaller than 3 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const png = bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10";
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp = String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  if (!((png && file.type === "image/png") || (jpeg && file.type === "image/jpeg") || (webp && file.type === "image/webp"))) {
    throw new Error("Choose a valid JPG, PNG, or WebP image.");
  }
  return {file};
}

export async function referenceUrl(ref: {url?: string; file?: File},user?:Identity) {
  if(ref.url?.startsWith("/api/media/")){
    if(!user)throw new Error("Media is unavailable.");
    const media=await loadMedia(user,ref.url.slice("/api/media/".length));
    if(!media)throw new Error("Media is unavailable.");
    ref={file:new File([media.blob],"reference."+media.mime.split("/")[1],{type:media.mime})};
  }
  if (ref.url) return ref.url;
  if (!ref.file) return undefined;
  const fal = createFalClient({credentials: process.env.FAL_KEY});
  return fal.storage.upload(ref.file, {lifecycle: {expiresIn: "7d"}});
}
