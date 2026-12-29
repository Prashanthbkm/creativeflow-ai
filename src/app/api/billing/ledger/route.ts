import {authorize,db} from "@/lib/cloud";
import {NextResponse} from "next/server";
export async function GET(request:Request){
 const user=await authorize(request);if(user instanceof NextResponse)return user;
 if(!user.cloud)return NextResponse.json({entries:[]});
 const {data,error}=await db().from("cf_ledger").select("id,delta,reason,created_at").eq("user_id",user.id).order("id",{ascending:false}).limit(25);
 if(error)return NextResponse.json({error:"Credit history unavailable."},{status:503});
 return NextResponse.json({entries:data},{headers:{"Cache-Control":"no-store"}});
}
