import {authClient,cloudMode,cloudReady,publicOrigin} from "@/lib/cloud";
import {NextResponse} from "next/server";
export async function GET(request:Request){
 try{
  if(!cloudMode()||!cloudReady()||!process.env.ALLOWED_GOOGLE_EMAILS?.trim())throw new Error();
  const origin=publicOrigin(request);
  const {data,error}=await(await authClient()).auth.signInWithOAuth({provider:"google",options:{redirectTo:origin+"/api/auth/callback"}});
  if(error||!data.url)throw new Error();
  return NextResponse.redirect(data.url);
 }catch{return NextResponse.redirect(new URL("/login?error=google_unavailable",request.url));}
}
