import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "creativeflow_session";
export const SESSION_SECONDS = 12 * 60 * 60;

function credentials() {
  const username = process.env.EVALUATOR_USERNAME;
  const password = process.env.EVALUATOR_PASSWORD;
  const secret = process.env.EVALUATOR_SESSION_SECRET;
  return username && password && secret && secret.length >= 32 ? {username, password, secret} : undefined;
}

function equal(a: string, b: string) {
  return timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
}

export function authConfigured() { return Boolean(credentials()); }

export function verifyCredentials(username: string, password: string) {
  const config = credentials();
  if (!config) return false;
  const userOK = equal(username, config.username);
  const passwordOK = equal(password, config.password);
  return userOK && passwordOK;
}

function sign(payload: string) {
  const config = credentials();
  if (!config) return "";
  // Changing the configured password or secret invalidates previous cookies.
  const key = createHmac("sha256", config.secret).update(JSON.stringify([config.username, config.password])).digest();
  return createHmac("sha256", key).update(payload).digest("base64url");
}

export function createSession() {
  const config = credentials();
  if (!config) throw new Error("Authentication is not configured.");
  const payload = Buffer.from(JSON.stringify({
    sub: config.username, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS,
    nonce: randomBytes(18).toString("base64url"),
  })).toString("base64url");
  return payload + "." + sign(payload);
}

export function isAuthorized(request: Request) {
  if (!credentials()) return false;
  const token = request.headers.get("cookie")?.split(";").map(item => item.trim())
    .find(item => item.startsWith(SESSION_COOKIE + "="))?.slice(SESSION_COOKIE.length + 1);
  if (!token || token.length > 2048) return false;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined || !equal(signature, sign(payload))) return false;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return claims.sub === credentials()?.username &&
      Number.isSafeInteger(claims.exp) && claims.exp > Math.floor(Date.now() / 1000);
  } catch { return false; }
}

export function sameOrigin(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const host = new URL(origin).host;
    return host === new URL(request.url).host || host === request.headers.get("host");
  } catch { return false; }
}

export function sessionCookieOptions(request: Request) {
  const hostname = new URL(request.url).hostname;
  // HTTP works only for localhost testing. Hosted sessions require HTTPS.
  const localNames = ["localhost", "127.0.0.1", "[::1]"];
  let headerHost = hostname;
  try { if (request.headers.get("host")) headerHost = new URL("http://" + request.headers.get("host")).hostname; } catch { headerHost = ""; }
  const local = localNames.includes(hostname) && localNames.includes(headerHost);
  return { httpOnly: true, secure: !local || new URL(request.url).protocol === "https:",
    sameSite: "lax" as const, path: "/", maxAge: SESSION_SECONDS };
}
