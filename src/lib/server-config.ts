import "server-only";
import { isAuthorized, sameOrigin } from "./auth";
import { NextResponse } from "next/server";

export function studioConfig() {
  const key = Boolean(process.env.FAL_KEY?.trim());
  return {
    imageEnabled: key && process.env.ENABLE_IMAGE_GENERATION === "true",
    agentEnabled: key && process.env.AGENT_MODE === "live" && process.env.FAL_AGENT_SCOPE_CONFIRMED === "true",
  };
}
export function fail(error: string, status = 400) {
  return NextResponse.json({success: false, error}, {status, headers: {"Cache-Control": "no-store"}});
}
export function guard(request: Request) {
  if (!isAuthorized(request)) return fail("Authentication required.", 401);
  if (!sameOrigin(request)) return fail("Cross-site requests are not allowed.", 403);
}
export function providerError(error: unknown) {
  const status = error && typeof error === "object" && "status" in error ? Number(error.status) : 500;
  const messages: Record<number, string> = {
    400: "The provider rejected this request. Try a simpler prompt or default settings.",
    401: "The server's fal credentials are invalid or expired.",
    402: "The fal account has insufficient credits.",
    403: "The fal key does not permit this request, or the account is restricted.",
    422: "The model rejected the input. Check the reference and settings.",
    429: "The provider is rate limited. Try again later.",
  };
  return {status: status >= 400 && status <= 599 ? status : 500, message: messages[status] || "The provider did not complete the request. Check your settings and try again."};
}
