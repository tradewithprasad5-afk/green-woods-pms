import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { timingSafeEqual } from "node:crypto";
import { getAdminDb } from "@/app/lib/firebaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function tokenMatches(expected: unknown, provided: unknown): boolean {
  const a = Buffer.from(String(expected || ""));
  const b = Buffer.from(String(provided || ""));
  return a.length >= 32 && a.length === b.length && timingSafeEqual(a, b);
}

function normalizeVilla(value: unknown): string[] {
  const villa = String(value || "");
  if (villa === "Both Villas") return ["Green Wood Villa", "Mountain Villa"];
  if (villa === "All Villas") return ["Green Wood Villa", "Mountain Villa", "Infinity Villa"];
  if (villa === "Rain Paradise") return ["Green Wood Villa"];
  if (villa === "Rain Heaven") return ["Mountain Villa"];
  return villa ? [villa] : [];
}

function publicBooking(doc: FirebaseFirestore.QueryDocumentSnapshot) {
  const data = doc.data();
  return { id: doc.id, bookingNumber: data.bookingNumber || "", bookingGroupId: data.bookingGroupId || "", villa: data.villa || "", customerName: data.customerName || "", phone: data.phone || "", email: data.email || "", customerId: data.customerId || "", checkIn: data.checkIn || "", checkOut: data.checkOut || "", consentStatus: data.consentStatus || "", consentId: data.consentId || "", status: data.status || "", adults: Number(data.adults) || 0, children: Number(data.children) || 0, guests: Number(data.guests) || 0 };
}

export async function GET(request: NextRequest) {
  try {
    const adminDb = getAdminDb();
    const bookingNumber = request.nextUrl.searchParams.get("bookingNumber")?.trim();
    const token = request.nextUrl.searchParams.get("token") || "";
    if (!bookingNumber || bookingNumber.length > 40 || token.length > 128) return NextResponse.json({ error: "Invalid consent link" }, { status: 400 });
    const snapshot = await adminDb.collection("bookings").where("bookingNumber", "==", bookingNumber).limit(1).get();
    if (snapshot.empty) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    const primary = publicBooking(snapshot.docs[0]);
    if (!tokenMatches(snapshot.docs[0].data().consentToken, token)) return NextResponse.json({ error: "This consent link is invalid or expired. Please request a new link from Green Woods." }, { status: 403 });
    if (primary.status === "Cancelled") return NextResponse.json({ error: "This booking has been cancelled" }, { status: 410 });
    let source = [primary];
    if (primary.bookingGroupId) {
      const grouped = await adminDb.collection("bookings").where("bookingGroupId", "==", primary.bookingGroupId).get();
      source = grouped.docs.map(publicBooking);
    }
    if (source.some((item) => item.consentStatus === "Completed" || item.consentId)) return NextResponse.json({ alreadySubmitted: true }, { status: 409 });
    let customer: Record<string, unknown> = {};
    if (primary.customerId) {
      const customerDoc = await adminDb.collection("customers").doc(primary.customerId).get();
      if (customerDoc.exists) { const data = customerDoc.data() || {}; customer = { phone: data.phone || primary.phone || "", email: data.email || primary.email || "" }; }
    }
    const villas = [...new Set(source.flatMap((item) => normalizeVilla(item.villa)))];
    const booking = { ...primary, bookingNumbers: [...new Set(source.map((item) => item.bookingNumber).filter(Boolean))], villas, sourceBookingIds: source.map((item) => item.id), sourceBookings: source, consentId: "stay-" + source.map((item) => item.bookingNumber).filter(Boolean).sort().join("-"), phone: primary.phone || "" };
    return NextResponse.json({ booking, customer }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Guest consent booking lookup failed", error);
    return NextResponse.json({ error: "Unable to load booking" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const adminDb = getAdminDb();
    const body = await request.json();
    const bookingNumber = String(body.bookingNumber || "").trim();
    const token = String(body.token || "");
    const guestName = String(body.guestName || "").trim();
    const signature = String(body.signature || "").trim();
    const phone = String(body.phone || "").trim();
    const email = String(body.email || "").trim();
    if (!bookingNumber || !guestName || !signature || token.length > 128) return NextResponse.json({ error: "Booking, guest name, signature and valid consent link are required" }, { status: 400 });
    if (guestName.length > 120 || signature.length > 120 || phone.length > 30 || email.length > 160) return NextResponse.json({ error: "One or more fields are too long" }, { status: 400 });
    const accepted = ["houseRules", "poolRules", "damageRules", "zeroTolerance", "liabilityWaiver", "guestDeclaration"];
    if (accepted.some((key) => body[key] !== true)) return NextResponse.json({ error: "All consent sections must be accepted" }, { status: 400 });
    const snapshot = await adminDb.collection("bookings").where("bookingNumber", "==", bookingNumber).limit(1).get();
    if (snapshot.empty) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    const primary = publicBooking(snapshot.docs[0]);
    if (!tokenMatches(snapshot.docs[0].data().consentToken, token)) return NextResponse.json({ error: "This consent link is invalid or expired. Please request a new link from Green Woods." }, { status: 403 });
    if (primary.status === "Cancelled") return NextResponse.json({ error: "Booking is cancelled" }, { status: 410 });
    let sourceDocs = [snapshot.docs[0]];
    if (primary.bookingGroupId) sourceDocs = (await adminDb.collection("bookings").where("bookingGroupId", "==", primary.bookingGroupId).get()).docs;
    if (sourceDocs.some((doc) => doc.data().consentStatus === "Completed" || doc.data().consentId)) return NextResponse.json({ error: "Consent has already been submitted" }, { status: 409 });
    const source = sourceDocs.map(publicBooking);
    const villas = [...new Set(source.flatMap((item) => normalizeVilla(item.villa)))];
    const bookingNumbers = [...new Set(source.map((item) => item.bookingNumber).filter(Boolean))];
    const consentId = "stay-" + bookingNumbers.slice().sort().join("-");
    const batch = adminDb.batch();
    batch.create(adminDb.collection("consents").doc(consentId), {
      consentId, bookingGroupId: primary.bookingGroupId, bookingNumber: bookingNumbers[0], bookingNumbers,
      customerName: guestName, villa: villas.join(" + "), villas, checkIn: primary.checkIn, checkOut: primary.checkOut,
      sourceBookingIds: source.map((item) => item.id), phone, email,
      adults: Math.max(1, Math.min(100, Number(body.adults) || 1)), children: Math.max(0, Math.min(100, Number(body.children) || 0)), guests: Math.max(1, Math.min(200, (Number(body.adults) || 1) + (Number(body.children) || 0))),
      vehicleNumber: String(body.vehicleNumber || "").slice(0, 30), emergencyContact: String(body.emergencyContact || "").slice(0, 30), signature,
      houseRules: true, poolRules: true, damageRules: true, zeroTolerance: true, liabilityWaiver: true, guestDeclaration: true,
      createdAt: FieldValue.serverTimestamp(),
    });
    for (const doc of sourceDocs) batch.update(doc.ref, {
      consentStatus: "Completed", customerName: guestName, phone,
      adults: Math.max(1, Math.min(100, Number(body.adults) || 1)), children: Math.max(0, Math.min(100, Number(body.children) || 0)), guests: Math.max(1, Math.min(200, (Number(body.adults) || 1) + (Number(body.children) || 0))),
      vehicleNumber: String(body.vehicleNumber || "").slice(0, 30), emergencyContact: String(body.emergencyContact || "").slice(0, 30),
      consentId, consentSubmittedAt: FieldValue.serverTimestamp(),
    });
    await batch.commit();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Guest consent submission failed", error);
    return NextResponse.json({ error: "Unable to submit consent" }, { status: 500 });
  }
}
