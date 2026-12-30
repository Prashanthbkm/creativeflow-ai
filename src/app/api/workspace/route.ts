import {authorize,db,uuid,liveAccess} from "@/lib/cloud";
import {NextResponse} from "next/server";
import {validateBrand} from "@/lib/creative-brief";
import {validateSkill} from "@/lib/saved-skills";
const json=(value:unknown,status=200)=>NextResponse.json(value,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(request:Request){
 const user=await authorize(request);if(user instanceof NextResponse)return user;
 if(!user.cloud)return json({cloud:false,projects:[],skills:[]});
 const client=db();
 const [projects,skills,brand]=await Promise.all([client.from("cf_projects").select("payload").eq("user_id",user.id).order("updated_at",{ascending:false}).limit(100),client.from("cf_skills").select("payload").eq("user_id",user.id).maybeSingle(),client.from("cf_brand").select("payload").eq("user_id",user.id).maybeSingle()]);
 if(projects.error||skills.error||brand.error)return json({error:"Unable to load cloud history."},503);
 return json({cloud:true,projects:projects.data.map(x=>x.payload),skills:skills.data?.payload||[],brand:brand.data?.payload});
}
export async function POST(request:Request){
 const user=await authorize(request);if(user instanceof NextResponse)return user;
 if(!user.cloud)return json({error:"Cloud storage not enabled."},503);
 try{
  const raw=await request.text();if(raw.length>1500000)return json({error:"Project too large."},413);
  const body=JSON.parse(raw);const client=db();
  if(body.action==="delete"&&uuid(body.id)){
   const {error}=await client.from("cf_projects").delete().eq("user_id",user.id).eq("id",body.id);if(error)throw error;
  }else if(body.action==="save"&&uuid(body.project?.id)&&typeof body.project.title==="string"&&Array.isArray(body.project.messages)&&body.project.messages.length<=250){
   if(!liveAccess(user))return json({error:"Project generation is not enabled for this account."},403);
   const {error}=await client.from("cf_projects").upsert({user_id:user.id,id:body.project.id,payload:body.project,updated_at:new Date().toISOString()},{onConflict:"user_id,id"});if(error)throw error;
  }else if(body.action==="brand"){
   const {error}=await client.from("cf_brand").upsert({user_id:user.id,payload:validateBrand(body.brand)});if(error)throw error;
  }else if(body.action==="skills"&&Array.isArray(body.skills)&&body.skills.length<=50){
   const skills=body.skills.map((skill:{id:string})=>{if(!uuid(skill.id))throw new Error();return {...validateSkill(skill as unknown as Parameters<typeof validateSkill>[0]),id:skill.id};});
   const {error}=await client.from("cf_skills").upsert({user_id:user.id,payload:skills});if(error)throw error;
  }else return json({error:"Invalid workspace request."},400);
  return json({success:true});
 }catch{return json({error:"Unable to save workspace data."},400);}
}
