import { NextResponse } from "next/server";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { guard } from "@/lib/server-config";

export async function POST(request: Request) {
  const rejected = guard(request);
  if (rejected) return rejected;
  const response = NextResponse.json({success: true}, {headers: {"Cache-Control": "no-store"}});
  response.cookies.set(SESSION_COOKIE, "", {...sessionCookieOptions(request), maxAge: 0});
  return response;
}
