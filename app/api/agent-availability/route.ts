import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/app/lib/firebaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type BookingRecord = {
  id: string;
  status?: string;
  villa?: string;
  checkIn?: string;
  checkOut?: string;
  bookingNumber?: string;
};

const VILLAS = [
  { name: "Green Wood Villa", floor: "Ground Floor" },
  { name: "Mountain Villa", floor: "First Floor" },
  { name: "Infinity Villa", floor: "Not specified" },
];

function villasForBooking(value: unknown): string[] {
  const villa = String(value || "");
  if (villa === "Both Villas") return VILLAS.slice(0, 2).map((item) => item.name);
  if (villa === "All Villas") return VILLAS.map((item) => item.name);
  if (villa === "Rain Paradise") return ["Green Wood Villa"];
  if (villa === "Rain Heaven") return ["Mountain Villa"];
  if (villa.includes(" + ")) return villa.split(" + ").map((item) => item.trim());
  return villa ? [villa] : [];
}

function validDate(value: string | null): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)));
}

export async function GET(request: NextRequest) {
  try {
    const checkIn = request.nextUrl.searchParams.get("checkIn");
    const checkOut = request.nextUrl.searchParams.get("checkOut");
    if (!validDate(checkIn) || !validDate(checkOut) || checkIn >= checkOut) {
      return NextResponse.json({ error: "Please provide a valid check-in and check-out date range." }, { status: 400 });
    }

    const snapshot = await getAdminDb().collection("bookings").get();
    const bookings: BookingRecord[] = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as BookingRecord);
    const results = VILLAS.map((villa) => {
      const conflict = bookings.find((booking) => {
        if (booking.status === "Cancelled" || !booking.checkIn || !booking.checkOut) return false;
        if (!villasForBooking(booking.villa).includes(villa.name)) return false;
        const existingIn = String(booking.checkIn).slice(0, 10);
        const existingOut = String(booking.checkOut).slice(0, 10);
        return checkIn < existingOut && checkOut > existingIn;
      });
      return {
        ...villa,
        available: !conflict,
        booking: conflict ? {
          bookingNumber: String(conflict.bookingNumber || ""),
          checkIn: String(conflict.checkIn || ""),
          checkOut: String(conflict.checkOut || ""),
        } : null,
      };
    });

    return NextResponse.json({ villas: results }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("Agent availability lookup failed", error);
    return NextResponse.json({ error: "Unable to check availability right now." }, { status: 500 });
  }
}
