import { ASPECT_RATIOS, CREATIVE_STYLES, DEFAULT_MODEL, EDIT_MODELS, IMAGE_MODELS } from "./models";
export type SkillMode = "agent" | "image" | "edit";
export type SkillDraft = {name: string; prompt: string; mode: SkillMode; model?: string; ratio?: string; style?: string};
export type SavedSkill = SkillDraft & {id: string; preset?: boolean};
export const SKILL_PRESETS: SavedSkill[] = [
 {id:"product-photo",name:"Product Hero Lab",mode:"image",model:DEFAULT_MODEL,ratio:"3:4",style:"Product Photography",prompt:"Photograph [product] as a commercial hero image. Compose a clean foreground, subtle depth, directional key light and accurate material details. Leave intentional space for later copy.",preset:true},
 {id:"campaign",name:"Campaign Art Director",mode:"agent",prompt:"Develop a visual concept for [brand/product]. Ask for the campaign objective, audience and placement when unclear. Propose one original image composition with lighting, palette and a single focal point. Ask for approval before generating one image.",preset:true},
 {id:"menu",name:"Menu Lens",mode:"image",model:DEFAULT_MODEL,ratio:"3:4",style:"Photorealistic",prompt:"Create a professionally photographed menu hero of [dish]. Keep portions believable, ingredients accurate, fresh textures and appetizing natural color. Use controlled side-light and an uncluttered food styling set.",preset:true},
 {id:"marketplace",name:"Catalog Rescue",mode:"edit",model:EDIT_MODELS[0].id,ratio:"1:1",style:"Product Photography",prompt:"Turn the reference of [product] into a clean e-commerce listing photo. Retain exact shape, proportions, material, branding and colors. Remove only background distractions; add a neutral setting and grounded soft shadow.",preset:true},
 {id:"portrait",name:"Portrait Atelier",mode:"edit",model:EDIT_MODELS[0].id,ratio:"3:4",style:"Photorealistic",prompt:"Refine the reference portrait of [subject] into a natural professional headshot. Preserve identity, facial structure, skin tone and natural skin texture; use flattering window light and a quiet background.",preset:true},
 {id:"interior",name:"Space & Light",mode:"image",model:DEFAULT_MODEL,ratio:"16:9",style:"Photorealistic",prompt:"Create a realistic architectural photograph of [space] with plausible room geometry, accurate scale, natural daylight, tactile finishes and a carefully balanced interior composition.",preset:true},
 {id:"social",name:"Social Ad Composer",mode:"image",model:DEFAULT_MODEL,ratio:"3:4",style:"Editorial",prompt:"Create an editorial advertising image for [product]. Give the subject a clear visual hierarchy and leave generous negative space for a headline. No invented logos or text. Match the audience and placement in the brief.",preset:true},
 {id:"refine",name:"Light & Finish",mode:"edit",model:EDIT_MODELS[0].id,ratio:"1:1",style:"Photorealistic",prompt:"Refine [subject] in the reference without changing its identity. Correct exposure and color, preserve fine detail and avoid excessive retouching.",preset:true},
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
