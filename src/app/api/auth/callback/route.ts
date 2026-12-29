import {authClient,cloudReady,cloudMode,googleAllowed,publicOrigin} from "@/lib/cloud";
import {NextResponse} from "next/server";
export async function GET(request:Request){
 try{
  if(!cloudMode()||!cloudReady())throw new Error();
  const origin=publicOrigin(request);
  const code=new URL(request.url).searchParams.get("code");
  if(!code)throw new Error();
  const auth=await authClient();
  const {data,error}=await auth.auth.exchangeCodeForSession(code);
  if(error||!data.user?.email_confirmed_at||!googleAllowed(data.user.email)){
   await auth.auth.signOut();
   return NextResponse.redirect(origin+"/login?error=not_invited");
  }
  return NextResponse.redirect(origin);
 }catch{return NextResponse.redirect(new URL("/login?error=google_failed",request.url));}
}
