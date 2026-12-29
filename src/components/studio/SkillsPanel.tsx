"use client";
import { useState } from "react";
import { Bookmark, Plus, Trash2, ArrowRight, ImageIcon, Sparkles, WandSparkles } from "lucide-react";
import { SKILL_PRESETS, loadSkills, saveSkills, validateSkill, type SavedSkill, type SkillDraft, type SkillMode } from "@/lib/saved-skills";
const modes = {agent:"Creative Agent",image:"Image Studio",edit:"Edit image"};
const icons = {agent:Sparkles,image:ImageIcon,edit:WandSparkles};
const empty: SkillDraft = {name:"",prompt:"",mode:"image"};
export default function SkillsPanel({draft, onUse, disabled, cloud, initialSkills, onSave}: {
  draft?: SkillDraft; onUse:(skill:SavedSkill)=>void; disabled?:boolean; cloud?:boolean; initialSkills?:SavedSkill[]; onSave?:(items:SavedSkill[])=>Promise<void>;
}) {
  const [saved,setSaved]=useState(()=>cloud?(initialSkills||[]):loadSkills());
  const [saving,setSaving]=useState(false);
  const [editor,setEditor]=useState<SkillDraft|undefined>(draft);
  const [error,setError]=useState("");
  async function persist(next:SavedSkill[]) {
    setSaving(true);
    try {if(cloud&&onSave)await onSave(next);else saveSkills(next);setSaved(next);setError("");return true;}
    catch {setError("Unable to save skills.");return false;}
    finally{setSaving(false);}
  }
  async function save(event:React.FormEvent) {
    event.preventDefault();
    if (!editor || saved.length>=50) {setError("You can save up to 50 skills.");return;}
    try {if(await persist([{...validateSkill(editor),id:crypto.randomUUID()},...saved]))setEditor(undefined);}
    catch(err){setError(err instanceof Error?err.message:"Unable to save skill.");}
  }
  return <section className="gallery-area reveal">
    <div className="skills-heading"><div className="gallery-heading"><h1>Saved skills</h1><p>Purpose-built creative workflows. Fill a brief, review your prompt, then create.</p></div>
      <button className="gold-button skills-new" disabled={disabled||saving} onClick={()=>{setEditor({...empty});setError("");}}><Plus size={17}/> New skill</button>
    </div>
    {editor&&<form className="skill-editor" onSubmit={save}>
      <h2>Save a creative recipe</h2>
      <label>Name<input value={editor.name} onChange={e=>setEditor({...editor,name:e.target.value})} maxLength={60} required placeholder="e.g. My coffee campaigns"/></label>
      <label>Mode<select value={editor.mode} onChange={e=>setEditor({...editor,mode:e.target.value as SkillMode,model:undefined})}>
        {Object.entries(modes).map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select></label>
      <label>Prompt<textarea value={editor.prompt} onChange={e=>setEditor({...editor,prompt:e.target.value})} maxLength={5000} required rows={4} placeholder="Describe the reusable workflow…"/></label>
      <div className="flex justify-end gap-2"><button type="button" className="mini-button" onClick={()=>setEditor(undefined)}>Cancel</button><button className="gold-button rounded-lg px-4 py-2" type="submit" disabled={saving}>Save skill</button></div>
    </form>}
    {error&&<p role="alert" className="error-banner">{error}</p>}
    <h2 className="skill-section-label"><Bookmark size={16}/> Your recipes</h2>
    {saved.length ? <div className="skill-grid">{saved.map(skill=>{
      const Icon=icons[skill.mode];return <article className="skill-card" key={skill.id}><div className="skill-card-top"><Icon size={20}/><span>{modes[skill.mode]}</span><button className="icon-button" disabled={disabled||saving} onClick={()=>persist(saved.filter(item=>item.id!==skill.id))} aria-label={"Delete "+skill.name}><Trash2 size={16}/></button></div><h3>{skill.name}</h3><p>{skill.prompt}</p><button className="mini-button" disabled={disabled||saving} onClick={()=>onUse(skill)}>Use skill <ArrowRight size={14}/></button></article>;
    })}</div>:<p className="skill-empty">Save a prompt you use often, or create your first recipe above.</p>}
    <h2 className="skill-section-label"><Sparkles size={16}/> Start with a recipe</h2>
    <div className="skill-grid">{SKILL_PRESETS.map(skill=>{
      const Icon=icons[skill.mode];return <article className="skill-card" key={skill.id}><div className="skill-card-top"><Icon size={20}/><span>{modes[skill.mode]}</span></div><h3>{skill.name}</h3><p>{skill.prompt}</p><button className="mini-button" disabled={disabled||saving} onClick={()=>onUse(skill)}>Use skill <ArrowRight size={14}/></button></article>;
    })}</div>
    <p className="footer-note">{cloud?"Recipes are saved in your cloud workspace.":"Recipes are saved in this browser."} Loading a skill does not use credits.</p>
  </section>;
}
