import crypto from "crypto";
import { cookies } from "next/headers";

export const AUTH_COOKIE_NAME = "dasan_finance_session";

function getSecret(): string {
  return (
    process.env.FINANCE_COOKIE_SECRET ||
    "default_fallback_secret_change_me_in_env_local_32chars"
  );
}

export function createSessionToken(adminName = "대표관리자"): string {
  const encodedName = Buffer.from(adminName, "utf8").toString("base64url");
  const payload = `dasan-auth:${encodedName}:${Date.now()}`;
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): {
  valid: boolean;
  adminName?: string;
} {
  if (!token) return { valid: false };
  const lastDot = token.lastIndexOf(".");
  if (lastDot === -1) return { valid: false };
  const payload = token.slice(0, lastDot);
  const sig = token.slice(lastDot + 1);

  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");

  try {
    const ok = crypto.timingSafeEqual(
      Buffer.from(sig, "utf8"),
      Buffer.from(expected, "utf8"),
    );
    if (!ok) return { valid: false };
    const parts = payload.split(":");
    const adminName = parts[1]
      ? Buffer.from(parts[1], "base64url").toString("utf8")
      : "대표관리자";
    return { valid: true, adminName };
  } catch {
    return { valid: false };
  }
}

export async function getSessionInfo(): Promise<{
  authenticated: boolean;
  adminName?: string;
}> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  const res = verifySessionToken(token);
  return { authenticated: res.valid, adminName: res.adminName };
}

export async function isAuthenticated(): Promise<boolean> {
  const info = await getSessionInfo();
  return info.authenticated;
}
