"use client";
import {useState} from "react";
import {type BrandKit,validateBrand} from "@/lib/creative-brief";
export default function BrandPanel({brand,onSave}:{brand:BrandKit;onSave:(value:BrandKit)=>Promise<void>}){
 const [draft,setDraft]=useState(brand),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);try{await onSave(validateBrand(draft));setNotice("Brand kit saved.");}catch{setNotice("Unable to save brand kit.");}finally{setBusy(false);}}
 return <section className="gallery-area reveal"><div className="gallery-heading"><h1>Brand kit</h1><p>Reuse your design direction across campaigns. Apply it when you need consistent imagery.</p></div>
 <form className="skill-editor cf-brand-form" onSubmit={save}>
 {([["name","Brand name","e.g. Ember Coffee"],["palette","Color palette","Espresso black, brass, cream"],["audience","Audience","Design-conscious coffee lovers"],["tone","Visual tone","Understated, editorial, warm"]] as const).map(([key,label,placeholder])=><label key={key}>{label}<input value={draft[key]} maxLength={160} onChange={e=>setDraft({...draft,[key]:e.target.value})} placeholder={placeholder}/></label>)}
 <button className="gold-button cf-panel-action" disabled={busy}>Save brand kit</button>{notice&&<p role="status">{notice}</p>}
 </form></section>;
}
