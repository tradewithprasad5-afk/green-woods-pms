"use client";

import { sendReceiptWhatsApp } from "@/app/lib/sendReceiptWhatsApp";
import { useRouter } from "next/navigation";

interface Props {
  selectedDate?: Date | null;
  villas: string[];
  bookings: Record<string, any>;
}

export default function BookingDrawer({ selectedDate, villas, bookings }: Props) {
  const router = useRouter();
  const formatDate = (date: string) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <h2 className="mb-3 text-base font-bold sm:mb-4 sm:text-lg">{selectedDate ? selectedDate.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "Select a Date"}</h2>
      <div className="space-y-3 sm:space-y-4">
        {villas.map((villa) => {
          const booking = bookings[villa];
          return <div key={villa} className="rounded-xl border p-3">
            <h3 className="mb-2 text-sm font-semibold sm:mb-3">{villa}</h3>
            {booking ? <>
              <p className="text-sm font-medium text-red-600">🔴 Booked</p>
              <p className="mt-2 text-sm"><strong>Guest:</strong> {booking.customerName}</p>
              <p className="text-sm text-slate-600">📅 {formatDate(booking.checkIn)} → {formatDate(booking.checkOut)}</p>
              <div className="mt-2 space-y-1 text-sm">
                <p>💰 <strong>Total:</strong> ₹{booking.totalAmount}</p>
                <p className="text-green-600">✅ <strong>Paid:</strong> ₹{booking.advancePaid}</p>
                <p className={booking.balanceAmount === 0 ? "font-semibold text-green-600" : "font-semibold text-red-600"}>{booking.balanceAmount === 0 ? "🟢 Fully Paid" : `🧾 Balance: ₹${booking.balanceAmount}`}</p>
              </div>
              <div className="mt-3 flex gap-2">
                <button onClick={() => router.push(`/payments?booking=${booking.bookingNumber}`)} className="flex-1 rounded-lg bg-green-600 py-1.5 text-xs font-medium text-white hover:bg-green-700 sm:text-sm">💰 Payments</button>
                <button onClick={() => sendReceiptWhatsApp(booking)} className="flex-1 rounded-lg bg-blue-600 py-1.5 text-xs font-medium text-white hover:bg-blue-700 sm:text-sm">📲 WhatsApp</button>
              </div>
            </> : <p className="text-sm font-medium text-green-600">🟢 Available</p>}
          </div>;
        })}
      </div>
    </div>
  );
}
