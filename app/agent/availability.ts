import { collection, getDocs } from "firebase/firestore";
import { db } from "@/app/lib/firebase";
import { villas } from "./data";

export async function checkAvailability(
  checkIn: Date,
  checkOut: Date
) {
  const snapshot = await getDocs(collection(db, "bookings"));

  const bookings = snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));

  const villaNamesForBooking = (value: string): string[] => {
    if (value === "Both Villas") return ["Green Wood Villa", "Mountain Villa"];
    if (value === "All Villas") return villas.map((item) => item.name);
    if (value === "Rain Paradise") return ["Green Wood Villa"];
    if (value === "Rain Heaven") return ["Mountain Villa"];
    if (value.includes(" + ")) return value.split(" + ").map((name) => name.trim());
    return [value];
  };

  const dateOnly = (value: Date | string) => {
    const raw = typeof value === "string" ? value : value.toISOString().slice(0, 10);
    const [year, month, day] = raw.slice(0, 10).split("-").map(Number);
    return new Date(year, month - 1, day);
  };

  return villas.map((villa) => {
    const conflict = bookings.find((booking: any) => {
      // Match both single-villa and legacy grouped booking labels.
      if (!villaNamesForBooking(String(booking.villa || "")).includes(villa.name)) return false;

      // Pending and confirmed reservations both block availability.
      if (booking.status === "Cancelled") return false;
      if (!booking.checkIn || !booking.checkOut) return false;

      const bookingIn = dateOnly(booking.checkIn);
      const bookingOut = dateOnly(booking.checkOut);

      // Check-in is inclusive; check-out is exclusive.
      return (
        dateOnly(checkIn) < bookingOut &&
        dateOnly(checkOut) > bookingIn
      );
    });

    return {
      ...villa,
      available: !conflict,
      booking: conflict || null,
    };
  });
}