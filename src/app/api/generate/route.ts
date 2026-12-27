import { NextResponse } from "next/server";
import { generateImage } from "@/lib/image-service";
import { guard, studioConfig, fail, providerError } from "@/lib/server-config";
import { reserveGeneration, releaseGeneration } from "@/lib/rate-limit";
import { parseReference, referenceUrl } from "@/lib/reference";
import { validateImageSettings } from "@/lib/policy";

export const maxDuration = 120;

export async function POST(request: Request) {
  const rejected = guard(request);
  if (rejected) return rejected;
  if (!studioConfig().imageEnabled) return fail("Live image generation is not configured.", 503);
  let reserved = false;
  try {
    const form = await request.formData();
    const settings = {
      prompt: String(form.get("prompt") ?? ""),
      model: String(form.get("model") ?? "fal-ai/flux/schnell"),
      aspectRatio: String(form.get("aspectRatio") ?? "1:1"),
      style: String(form.get("style") ?? ""),
    };
    let reference;
    try {
      reference = await parseReference(form);
      validateImageSettings(settings, Boolean(reference.url || reference.file));
    } catch (error) { return fail(error instanceof Error ? error.message : "Invalid settings."); }
    const reservation = reserveGeneration();
    if (!reservation.allowed) return fail(reservation.error!, 429);
    reserved = true;
    const url = await referenceUrl(reference);
    return NextResponse.json({...await generateImage(settings, url), remaining: reservation.remaining});
  } catch (error) {
    const e = providerError(error);
    return fail(e.message, e.status);
  } finally { if (reserved) releaseGeneration(); }
}
