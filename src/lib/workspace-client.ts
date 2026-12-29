import type {Conversation} from "./chat-storage";
import type {SavedSkill} from "./saved-skills";
import type {BrandKit} from "./creative-brief";
export type Workspace={cloud:boolean;projects:Conversation[];skills:SavedSkill[];brand?:BrandKit};
export async function readWorkspace():Promise<Workspace>{
 const response=await fetch("/api/workspace",{cache:"no-store"});
 if(!response.ok)throw new Error("Unable to load cloud workspace.");
 return response.json();
}
export async function saveWorkspace(payload:unknown){
 const response=await fetch("/api/workspace",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
 if(!response.ok)throw new Error("Cloud save failed. Try again.");
}
