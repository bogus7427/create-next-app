import { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  createSessionToken,
  getSessionInfo,
} from "@/lib/auth";

export async function GET() {
  const session = await getSessionInfo();
  return NextResponse.json(session);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const password = String(body.password || "");
  const coAdmins: { name: string; role: string; password: string }[] =
    Array.isArray(body.coAdmins) ? body.coAdmins : [];
  const expected = process.env.FINANCE_ACCESS_PASSWORD;

  if (!expected) {
    return NextResponse.json(
      { error: "서버에 FINANCE_ACCESS_PASSWORD가 설정되지 않았습니다." },
      { status: 500 },
    );
  }

  let matchedName = "";
  if (password === expected) {
    matchedName = "대표관리자";
  } else {
    const found = coAdmins.find((a) => a.password && a.password === password);
    if (found) {
      matchedName = found.role ? `${found.name} (${found.role})` : found.name;
    }
  }

  if (!matchedName) {
    return NextResponse.json(
      { error: "비밀번호가 올바르지 않습니다." },
      { status: 401 },
    );
  }

  const token = createSessionToken(matchedName);
  const res = NextResponse.json({ authenticated: true, adminName: matchedName });
  res.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.delete(AUTH_COOKIE_NAME);
  return res;
}
