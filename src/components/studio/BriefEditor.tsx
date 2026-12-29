"use client";
import {useState} from "react";
import {X,ArrowRight} from "lucide-react";
import {buildBrief,type Brief} from "@/lib/creative-brief";
import type {SavedSkill} from "@/lib/saved-skills";
export default function BriefEditor({skill,onClose,onUse}:{skill:SavedSkill;onClose:()=>void;onUse:(skill:SavedSkill)=>void}){
 const [brief,setBrief]=useState<Brief>({subject:"",audience:"",placement:"",light:"",details:""});
 const [realistic,setRealistic]=useState(true);
 return <div className="cf-brief-backdrop" onClick={onClose}><form className="cf-brief" role="dialog" aria-modal="true" aria-label={skill.name+" creative brief"} onKeyDown={e=>{if(e.key==="Escape")onClose();}} onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();if(brief.subject.trim())onUse({...skill,prompt:buildBrief(skill.prompt,brief,realistic),style:realistic?(skill.style||"Photorealistic"):""});}}>
 <div className="cf-panel-title"><div><small>Creative brief</small><h2>{skill.name}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close brief"><X size={20}/></button></div>
 <p>Describe the job. Review the finished prompt before spending credits.</p>
 <label>Subject / product<input required autoFocus maxLength={180} value={brief.subject} onChange={e=>setBrief({...brief,subject:e.target.value})} placeholder="e.g. Amber perfume bottle"/></label>
 <div className="cf-brief-grid"><label>Target audience<input maxLength={120} value={brief.audience} onChange={e=>setBrief({...brief,audience:e.target.value})} placeholder="Premium shoppers"/></label>
 <label>Placement<select value={brief.placement} onChange={e=>setBrief({...brief,placement:e.target.value})}><option value="">Choose placement</option><option>Instagram portrait</option><option>Website hero</option><option>Marketplace listing</option><option>Printed campaign</option></select></label></div>
 <label>Lighting<select value={brief.light} onChange={e=>setBrief({...brief,light:e.target.value})}><option value="">Automatic</option><option>Warm window sunlight</option><option>Soft studio light</option><option>Natural daylight</option><option>Dramatic directional light</option></select></label>
 <label>Details to preserve<textarea rows={2} maxLength={500} value={brief.details} onChange={e=>setBrief({...brief,details:e.target.value})} placeholder="Colors, materials, background, copy space…"/></label>
 <label className="cf-check"><input type="checkbox" checked={realistic} onChange={e=>setRealistic(e.target.checked)}/> Realistic photography direction</label>
 <button className="gold-button cf-panel-action" disabled={!brief.subject.trim()} type="submit">Review prompt <ArrowRight size={17}/></button>
 </form></div>;
}
