import crypto from "crypto";
import { cookies } from "next/headers";

export const AUTH_COOKIE_NAME = "dasan_finance_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

// 공동관리자 기능이 있던 이전 버전의 세션(dasan-auth)은 더 이상 인정하지 않는다.
const TOKEN_PREFIX = "dasan-auth-v2";

function getSecret(): string {
  return (
    process.env.FINANCE_COOKIE_SECRET ||
    "default_fallback_secret_change_me_in_env_local_32chars"
  );
}

function sign(payload: string): string {
  return crypto.createHmac("sha256", getSecret()).update(payload).digest("hex");
}

export function createSessionToken(): string {
  const payload = `${TOKEN_PREFIX}:${Date.now()}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const lastDot = token.lastIndexOf(".");
  if (lastDot === -1) return false;
  const payload = token.slice(0, lastDot);
  const sig = Buffer.from(token.slice(lastDot + 1), "utf8");
  const expected = Buffer.from(sign(payload), "utf8");
  if (sig.length !== expected.length) return false;
  if (!crypto.timingSafeEqual(sig, expected)) return false;

  const [prefix, issuedAt] = payload.split(":");
  const age = Date.now() - Number(issuedAt);
  return prefix === TOKEN_PREFIX && age <= SESSION_MAX_AGE_SECONDS * 1000;
}

export async function isAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(AUTH_COOKIE_NAME)?.value);
}
