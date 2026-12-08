import { NextResponse } from "next/server";
import { isFirebaseConfigured } from "@/lib/env";
import { getAuthenticatedUser } from "@/lib/auth";
import { getFirebaseAdminAuth } from "@/lib/firebase/admin";

export async function GET(request: Request) {
  const configured = isFirebaseConfigured();
  return NextResponse.json({
    configured,
    demoMode: !configured,
    user: await getAuthenticatedUser(request),
  });
}

export async function POST(request: Request) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ configured: false, user: null }, { status: 503 });
  }
  const authorization = request.headers.get("authorization") || "";
  const idToken = authorization.toLowerCase().startsWith("bearer ") ? authorization.slice(7).trim() : "";
  if (!idToken) return NextResponse.json({ error: "Firebase ID token required." }, { status: 401 });
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Valid Firebase sign-in required." }, { status: 401 });
  const expiresIn = 5 * 24 * 60 * 60 * 1000;
  const auth = await getFirebaseAdminAuth();
  const sessionCookie = await auth.createSessionCookie(idToken, { expiresIn });
  const response = NextResponse.json({ configured: true, user });
  response.cookies.set("__session", sessionCookie, {
    maxAge: expiresIn / 1000,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ signedOut: true });
  response.cookies.set("__session", "", { maxAge: 0, httpOnly: true, path: "/" });
  return response;
}
