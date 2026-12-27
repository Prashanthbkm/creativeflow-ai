import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const authorized = isAuthorized(request);
  if (path === "/api/auth/login") return NextResponse.next();
  if (path === "/login") {
    return authorized ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }
  if (authorized) {
    const response = NextResponse.next();
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
  if (path.startsWith("/api/")) return NextResponse.json(
    {success: false, error: "Sign in to CreativeFlow."},
    {status: 401, headers: {"Cache-Control": "no-store"}}
  );
  const response = NextResponse.redirect(new URL("/login", request.url));
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
