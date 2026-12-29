import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
// Page navigation only; EVERY API route performs authoritative server authentication.
// Supabase session cookies are validated by getUser in the API, not here.
export function proxy(request: NextRequest) {
  const path=request.nextUrl.pathname;
  if(path.startsWith("/api/"))return NextResponse.next();
  const evaluator=isAuthorized(request);
  const cloud=process.env.WORKSPACE_MODE==="cloud";
  const possibleGoogle=cloud&&request.cookies.getAll().some(c=>/^sb-.*-auth-token(\.\d+)?$/.test(c.name));
  if(path==="/login")return evaluator?NextResponse.redirect(new URL("/",request.url)):NextResponse.next();
  if(evaluator||possibleGoogle){
    const response=NextResponse.next();response.headers.set("Cache-Control","no-store");return response;
  }
  return NextResponse.redirect(new URL("/login",request.url));
}
export const config={matcher:["/((?!_next/static|_next/image|favicon.ico).*)"]};
