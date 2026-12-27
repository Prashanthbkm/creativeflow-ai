import { ASPECT_RATIOS, CREATIVE_STYLES, DEFAULT_MODEL, EDIT_MODELS, IMAGE_MODELS } from "./models";
export type SkillMode = "agent" | "image" | "edit";
export type SkillDraft = {name: string; prompt: string; mode: SkillMode; model?: string; ratio?: string; style?: string};
export type SavedSkill = SkillDraft & {id: string; preset?: boolean};
export const SKILL_PRESETS: SavedSkill[] = [
  {id:"product-photo",name:"Product photography",mode:"image",model:DEFAULT_MODEL,ratio:"1:1",style:"Product Photography",prompt:"Create a polished studio photograph of [product] on a clean neutral pedestal, soft directional lighting, realistic textures and refined editorial composition.",preset:true},
  {id:"social-creative",name:"Social media creative",mode:"image",model:DEFAULT_MODEL,ratio:"3:4",style:"Minimalist",prompt:"Create a visually striking social media advertisement for [brand/product] with one clear focal point, a cohesive palette and generous negative space for a short headline.",preset:true},
  {id:"brand-direction",name:"Brand creative direction",mode:"agent",prompt:"Help me develop a visual identity for [brand]. Ask about the audience, product and desired mood, then suggest an original image concept.",preset:true},
  {id:"image-refine",name:"Image enhancement",mode:"edit",model:EDIT_MODELS[0].id,ratio:"1:1",prompt:"Refine the reference photo with natural studio lighting, balanced color and a clean professional background. Preserve the original subject and its distinctive details.",preset:true},
];
const STORAGE_KEY = "creativeflow-saved-skills-v1";
export function validateSkill(draft: SkillDraft) {
  if (!draft.name.trim() || draft.name.length > 60 || !draft.prompt.trim() || draft.prompt.length > 5000) throw new Error("Enter a name and prompt within the character limits.");
  if (!["agent","image","edit"].includes(draft.mode)) throw new Error("Invalid creation mode.");
  const choices = draft.mode === "edit" ? EDIT_MODELS : IMAGE_MODELS;
  return {name:draft.name.trim(),prompt:draft.prompt.trim(),mode:draft.mode,
    model: choices.some(item=>item.id===draft.model) ? draft.model : choices[0].id,
    ratio: ASPECT_RATIOS.some(item=>item.id===draft.ratio) ? draft.ratio : "1:1",
    style: CREATIVE_STYLES.some(item=>item===draft.style) ? draft.style : ""};
}
export function loadSkills(): SavedSkill[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0,50).flatMap(item=>{
      try { if (!item || typeof item.id!=="string") return []; return [{...validateSkill(item),id:item.id}]; }
      catch { return []; }
    });
  } catch { return []; }
}
export function saveSkills(skills: SavedSkill[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(skills.slice(0,50)));
}
