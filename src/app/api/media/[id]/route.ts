import {authorize} from "@/lib/cloud";
import {loadMedia} from "@/lib/media-archive";
import {NextResponse} from "next/server";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const user=await authorize(request);if(user instanceof NextResponse)return user;
 const media=await loadMedia(user,(await params).id);
 if(!media)return new Response("Image not found",{status:404});
 return new Response(media.blob,{headers:{"Content-Type":media.mime,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
