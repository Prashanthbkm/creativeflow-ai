export type BrandKit={name:string;palette:string;audience:string;tone:string};
export const emptyBrand:BrandKit={name:"",palette:"",audience:"",tone:""};
export function validateBrand(value:unknown):BrandKit{
 if(!value||typeof value!=="object")throw new Error("Invalid brand.");
 const input=value as Record<string,unknown>;
 const result={...emptyBrand};
 for(const key of Object.keys(result) as (keyof BrandKit)[]){
  const text=input[key];if(typeof text!=="string"||text.length>160)throw new Error("Keep each brand field under 160 characters.");result[key]=text.trim();
 }
 return result;
}
export function brandPrompt(prompt:string,brand:BrandKit){
 const parts=[["Brand",brand.name],["Palette",brand.palette],["Audience",brand.audience],["Tone",brand.tone]].filter(x=>x[1]).map(x=>x.join(": "));
 return parts.length?prompt+"\nBrand guidelines: "+parts.join("; ")+". Preserve product details; use brand name only as requested.":prompt;
}
export const PHOTO_DIRECTION="Natural optical perspective, plausible shadows and reflections, physically believable materials, realistic texture, controlled highlights, and professional commercial composition. Avoid plastic skin, warped geometry, artificial glow and invented text.";
export function photographicPrompt(prompt:string,style?:string){
 return ["Photorealistic","Product Photography","Luxury","Editorial"].includes(style||"")?prompt+"\nPhotography direction: "+PHOTO_DIRECTION:prompt;
}
export type Brief={subject:string;audience:string;placement:string;light:string;details:string};
export function buildBrief(prompt:string,brief:Brief,realistic:boolean){
 const subject=brief.subject.trim();
 const base=prompt.replace(/\[[^\]]+\]/g,subject).trim();
 return [base,"Subject / reference: "+subject,brief.audience&&"Audience: "+brief.audience,brief.placement&&"Placement: "+brief.placement,brief.light&&"Lighting: "+brief.light,brief.details&&"Details and constraints: "+brief.details,realistic&&PHOTO_DIRECTION].filter(Boolean).map(line=>String(line).replace(/\.+$/,"")+".").join("\n");
}
