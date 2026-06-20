import { NextResponse } from "next/server";
import { createSession, verifyPassword } from "@/lib/auth";

export async function POST(request: Request) {
  const { password } = await request.json();
  const storedHash = process.env.AUTH_PASSWORD_HASH;

  if (!storedHash) {
    const plaintext = process.env.AUTH_PASSWORD;
    if (!plaintext || password !== plaintext) {
      return NextResponse.json({ error: "Invalid password" }, { status: 401 });
    }
  } else {
    const valid = await verifyPassword(password, storedHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid password" }, { status: 401 });
    }
  }

  const token = await createSession();
  const response = NextResponse.json({ ok: true });
  response.cookies.set("session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
