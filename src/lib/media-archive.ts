import "server-only";
import {createHash} from "node:crypto";
import {db,uuid,type Identity} from "./cloud";
import {isFalImageUrl} from "./policy";
const bucket="creativeflow-private";
const max=20*1024*1024;
export async function archiveImage(user:Identity,url:string,mime:string) {
  if(!user.cloud)return url;
  if(!isFalImageUrl(url)||!["image/png","image/jpeg","image/webp"].includes(mime)) throw new Error("Unsupported output.");
  const client=db();
  const existing=await client.from("cf_media").select("id").eq("user_id",user.id).eq("source_url",url).maybeSingle();
  if(existing.error)throw existing.error;
  if(existing.data)return "/api/media/"+existing.data.id;
  const response=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(20000),cache:"no-store"});
  if(!response.ok||!response.body||Number(response.headers.get("content-length")||0)>max)throw new Error("Media not available.");
  const type=response.headers.get("content-type")?.split(";")[0]||mime;
  if(!["image/png","image/jpeg","image/webp"].includes(type))throw new Error("Unsupported media type.");
  const reader=response.body.getReader();const chunks:Uint8Array[]=[];let length=0;
  while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>max){await reader.cancel();throw new Error("Image too large.");}chunks.push(value);}
  const bytes=Buffer.concat(chunks);
  const path=user.id+"/"+createHash("sha256").update(url).digest("hex")+"."+type.split("/")[1];
  const stored=await client.storage.from(bucket).upload(path,bytes,{contentType:type,upsert:true});
  if(stored.error)throw stored.error;
  const {error}=await client.from("cf_media").upsert({user_id:user.id,source_url:url,object_path:path,mime_type:type},{onConflict:"user_id,source_url",ignoreDuplicates:true});
  if(error)throw error;
  const saved=await client.from("cf_media").select("id").eq("user_id",user.id).eq("source_url",url).single();
  if(saved.error)throw saved.error;
  return "/api/media/"+saved.data.id;
}
export async function loadMedia(user:Identity,id:string) {
  if(!user.cloud||!uuid(id))return null;
  const row=await db().from("cf_media").select("object_path,mime_type").eq("user_id",user.id).eq("id",id).maybeSingle();
  if(row.error||!row.data)return null;
  const object=await db().storage.from(bucket).download(row.data.object_path);
  if(object.error)return null;
  return {blob:object.data,mime:row.data.mime_type};
}
export async function archiveSnapshot<T extends {artifacts?:{files?:{url:string;mime_type:string}[]}[]}>(user:Identity,snapshot:T):Promise<T & {archiveWarning?:boolean}> {
  if(!user.cloud || !snapshot.artifacts?.length)return snapshot;
  let archiveWarning=false;
  const artifacts=await Promise.all(snapshot.artifacts.map(async artifact=>({...artifact,files:await Promise.all((artifact.files||[]).map(async file=>{
    try{return {...file,url:await archiveImage(user,file.url,file.mime_type)};}
    catch{archiveWarning=true;return file;}
  }))})));
  return {...snapshot,artifacts,archiveWarning};
}
