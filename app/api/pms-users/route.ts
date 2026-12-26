import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/app/lib/firebaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const OWNER_EMAIL = "vicharetejas9@gmail.com";
const USER_EMAIL_DOMAIN = "accounts.greenwoodspms.com";

async function requireOwner(request: NextRequest) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new Error("UNAUTHENTICATED");
  const decoded = await getAdminAuth().verifyIdToken(token);
  if ((decoded.email || "").toLowerCase() !== OWNER_EMAIL) throw new Error("FORBIDDEN");
  return decoded;
}

export async function POST(request: NextRequest) {
  try {
    await requireOwner(request);
    const body = await request.json();
    const userId = String(body.userId || "").trim().toLowerCase();
    const password = String(body.password || "");
    const displayName = String(body.displayName || "").trim().slice(0, 80);
    if (!/^[a-z0-9][a-z0-9._-]{2,23}$/.test(userId)) {
      return NextResponse.json({ error: "User ID must be 3–24 characters: letters, numbers, dot, underscore or hyphen." }, { status: 400 });
    }
    if (password.length < 10 || password.length > 128) {
      return NextResponse.json({ error: "Password must be at least 10 characters." }, { status: 400 });
    }
    if (!displayName) return NextResponse.json({ error: "Enter the client's name." }, { status: 400 });
    const email = userId + "@" + USER_EMAIL_DOMAIN;
    const adminAuth = getAdminAuth();
    const existing = await getAdminDb().collection("pmsUsers").doc(userId).get();
    if (existing.exists) return NextResponse.json({ error: "That User ID is already in use." }, { status: 409 });
    const created = await adminAuth.createUser({ email, password, displayName, disabled: false });
    try {
      const profile = {
        uid: created.uid, userId, displayName, email, role: "staff", active: true,
        createdAt: new Date().toISOString(),
      };
      const batch = getAdminDb().batch();
      batch.set(getAdminDb().collection("pmsUsers").doc(userId), profile);
      batch.set(getAdminDb().collection("pmsUserProfiles").doc(created.uid), { userId, displayName, role: "staff", active: true });
      await batch.commit();
    } catch (error) {
      await adminAuth.deleteUser(created.uid);
      throw error;
    }
    return NextResponse.json({ success: true, userId, displayName });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "UNAUTHENTICATED") return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
    if (code === "FORBIDDEN") return NextResponse.json({ error: "Only the Green Woods owner can create accounts." }, { status: 403 });
    if (code.includes("email-already-exists")) return NextResponse.json({ error: "That User ID is already in use." }, { status: 409 });
    console.error("PMS account creation failed", error);
    return NextResponse.json({ error: "Unable to create account. Check Firebase Admin configuration." }, { status: 500 });
  }
}
