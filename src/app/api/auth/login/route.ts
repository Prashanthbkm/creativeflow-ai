import { NextResponse } from "next/server";
import { authConfigured, verifyCredentials, createSession, SESSION_COOKIE, sessionCookieOptions, sameOrigin } from "@/lib/auth";
import { fail } from "@/lib/server-config";

type LoginLimit = { failures: number; resetAt: number };
const globalState = globalThis as typeof globalThis & {creativeflowLoginLimit?: LoginLimit};
const attempt = globalState.creativeflowLoginLimit ??= {failures: 0, resetAt: 0};
const windowMs = 10 * 60 * 1000;

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Invalid request origin.", 403);
  if (!authConfigured()) return fail("Workspace login is not configured. Contact the owner.", 503);
  if (Date.now() >= attempt.resetAt) {attempt.failures = 0; attempt.resetAt = Date.now() + windowMs;}
  if (attempt.failures >= 8) return fail("Too many attempts. Try again in 10 minutes.", 429);
  if (!request.headers.get("content-type")?.includes("application/json")) return fail("Invalid request format.");
  let body;
  try {body = await request.json();} catch {return fail("Invalid request format.");}
  if (!body || typeof body.username !== "string" || typeof body.password !== "string" ||
      body.username.length > 200 || body.password.length > 1024) return fail("Enter a valid username and password.");
  if (!verifyCredentials(body.username.trim(), body.password)) {
    attempt.failures++;
    return fail("Incorrect username or password.", 401);
  }
  attempt.failures = 0;
  const response = NextResponse.json({success: true}, {headers: {"Cache-Control": "no-store"}});
  response.cookies.set(SESSION_COOKIE, createSession(), sessionCookieOptions(request));
  return response;
}
