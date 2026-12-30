import { NextResponse } from "next/server";
import { generateImage } from "@/lib/image-service";
import { studioConfig, fail, providerError } from "@/lib/server-config";
import { authorizeLive } from "@/lib/cloud";
import { reserve, release } from "@/lib/credits";
import { archiveImage } from "@/lib/media-archive";
import { parseReference, referenceUrl } from "@/lib/reference";
import { validateImageSettings } from "@/lib/policy";

export const maxDuration = 120;

export async function POST(request: Request) {
  const user = await authorizeLive(request);
  if (user instanceof NextResponse) return user;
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
    const reservation = await reserve(user, reference.url || reference.file ? "edit" : "image");
    if (!reservation.allowed) return fail(reservation.error!, 429);
    reserved = true;
    const url = await referenceUrl(reference,user);
    const result = await generateImage(settings, url);
    let archiveWarning=false;
    let beforeUrl:string|undefined;
    if(url&&user.cloud){
      try{beforeUrl=reference.url?.startsWith("/api/media/")?reference.url:await archiveImage(user,url,reference.file?.type||"image/jpeg");}
      catch{archiveWarning=true;}
    }else if(url){beforeUrl=url;}
    const images=await Promise.all(result.images.map(async image=>{
      try{return {...image,url:await archiveImage(user,image.url,image.content_type||"image/jpeg")};}
      catch{archiveWarning=true;return image;}
    }));
    return NextResponse.json({...result,images,beforeUrl,archiveWarning,remaining:reservation.remaining});
  } catch (error) {
    const e = providerError(error);
    return fail(e.message, e.status);
  } finally { if (reserved) release(user); }
}
