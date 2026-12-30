import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { isAuthorized, sameOrigin } from "./auth";
import { NextResponse } from "next/server";
import {isVerifiedGoogleAccount,hasLiveAccess} from "./account-policy";

export const EVALUATOR_ID = "00000000-0000-4000-8000-000000000001";
export type Identity = {id:string; name:string; cloud:boolean; evaluator:boolean};
export function cloudMode() {return process.env.WORKSPACE_MODE === "cloud";}
export function cloudReady() {return !!(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);}
export function db() {
  if (!cloudReady()) throw new Error("Cloud setup incomplete.");
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {auth:{persistSession:false,autoRefreshToken:false}});
}
export async function authClient() {
  const jar = await cookies();
  return createServerClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{
    cookies:{getAll:()=>jar.getAll(),setAll:items=>items.forEach(({name,value,options})=>jar.set(name,value,{...options,httpOnly:true}))}
  });
}
export function liveAccess(user: Identity) {
  return hasLiveAccess(user, process.env.ALLOWED_GOOGLE_EMAILS);
}
export async function identity(request: Request): Promise<Identity|null> {
  if (cloudMode() && !cloudReady()) return null;
  if (isAuthorized(request)) return {id:EVALUATOR_ID,name:"Evaluator",cloud:cloudMode(),evaluator:true};
  if (!cloudMode()) return null;
  const {data:{user}} = await (await authClient()).auth.getUser();
  if (!user || !isVerifiedGoogleAccount(user)) return null;
  return {id:user.id,name:user.email || "Google workspace",cloud:true,evaluator:false};
}
export async function authorize(request: Request): Promise<Identity|NextResponse> {
  if (!sameOrigin(request)) return NextResponse.json({success:false,error:"Cross-site requests are not allowed."},{status:403});
  try {
    if (cloudMode() && !cloudReady()) return NextResponse.json({success:false,error:"Cloud workspace not configured."},{status:503});
    const user = await identity(request);
    return user || NextResponse.json({success:false,error:"Authentication required."},{status:401});
  } catch {return NextResponse.json({success:false,error:"Unable to verify the workspace session."},{status:503});}
}
export async function authorizeLive(request: Request): Promise<Identity|NextResponse> {
  const user = await authorize(request);
  if (user instanceof NextResponse) return user;
  if (!liveAccess(user)) return NextResponse.json({success:false,error:"Live generation and test checkout are reserved for authorized evaluation accounts. You can explore creative skills and save your brand kit."},{status:403});
  return user;
}
export function publicOrigin(request:Request) {
  const configured = process.env.APP_ORIGIN;
  if (configured) {
    const origin = new URL(configured);
    if (origin.protocol !== "https:" && !(origin.protocol==="http:" && ["localhost","127.0.0.1"].includes(origin.hostname))) throw new Error("Invalid APP_ORIGIN");
    return origin.origin;
  }
  const url = new URL(request.url);
  if (["localhost","127.0.0.1"].includes(url.hostname)) return url.origin;
  throw new Error("Configure APP_ORIGIN before deploying.");
}
export function uuid(value:unknown):value is string {
  return typeof value==="string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
