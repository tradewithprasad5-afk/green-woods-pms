import { NextResponse } from "next/server";
import { getAdminDb } from "@/app/lib/firebaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!id || id.length > 150 || id.includes("/")) {
      return NextResponse.json({ error: "Invalid receipt link" }, { status: 400 });
    }

    const db = getAdminDb();
    const bookingSnap = await db.collection("bookings").doc(id).get();
    if (!bookingSnap.exists) {
      return NextResponse.json({ error: "Booking not found. Please contact Green Woods." }, { status: 404 });
    }

    const data = bookingSnap.data() || {};
    let phone = String(data.phone || "");
    if (data.customerId) {
      const customerSnap = await db.collection("customers").doc(String(data.customerId)).get();
      if (customerSnap.exists) phone = String(customerSnap.data()?.phone || phone);
    }

    return NextResponse.json({
      booking: {
        id: bookingSnap.id,
        bookingNumber: String(data.bookingNumber || ""),
        customerName: String(data.customerName || ""),
        phone,
        villa: String(data.villa || ""),
        checkIn: String(data.checkIn || ""),
        checkOut: String(data.checkOut || ""),
        totalAmount: Number(data.totalAmount) || 0,
        advancePaid: Number(data.advancePaid) || 0,
        balanceAmount: Number(data.balanceAmount) || 0,
      },
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    console.error("Booking receipt lookup failed", error);
    return NextResponse.json({ error: "Unable to load booking receipt" }, { status: 500 });
  }
}
