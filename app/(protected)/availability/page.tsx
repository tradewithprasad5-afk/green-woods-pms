"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../lib/firebase";
import CalendarGrid from "./components/CalendarGrid";
import BookingDrawer from "./components/BookingDrawer";

interface Booking {
  id: string;
  customerId?: string;
  customerName: string;
  bookingNumber?: string;
  villa: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  totalAmount: number;
  advancePaid: number;
  balanceAmount: number;
  status: string;
}

const villas = ["Green Wood Villa", "Mountain Villa", "Infinity Villa"];
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function AvailabilityPage() {
  const router = useRouter();
  const today = new Date();
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<Date | null>(today);

  function formatDate(date: Date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  async function loadBookings() {
    setLoading(true);
    try {
      const snapshot = await getDocs(collection(db, "bookings"));
      setBookings(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })) as Booking[]);
    } catch (error) {
      console.error("Error loading bookings:", error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadBookings(); }, []);

  function getBooking(villa: string, date: Date) {
    const current = formatDate(date);
    return bookings.find((item) =>
      (item.villa === villa || item.villa === "All Villas" || item.villa === "Both Villas" || (item.villa === "Rain Paradise" && villa === "Green Wood Villa") || (item.villa === "Rain Heaven" && villa === "Mountain Villa")) &&
      item.status !== "Cancelled" && current >= item.checkIn && current < item.checkOut
    );
  }

  const selectedBookings = useMemo(() => {
    if (!selectedDate) return {};
    return Object.fromEntries(villas.map((villa) => [villa, getBooking(villa, selectedDate)]));
  }, [bookings, selectedDate]);

  const occupiedToday = villas.filter((villa) => {
    const current = formatDate(today);
    return bookings.some((booking) =>
      (booking.villa === villa || booking.villa === "All Villas" || booking.villa === "Both Villas" || (booking.villa === "Rain Paradise" && villa === "Green Wood Villa") || (booking.villa === "Rain Heaven" && villa === "Mountain Villa")) &&
      booking.status !== "Cancelled" && current >= booking.checkIn && current < booking.checkOut
    );
  }).length;

  function createBooking(villa: string) {
    if (!selectedDate) return;
    if (getBooking(villa, selectedDate)) {
      alert(`${villa} is already booked for this date.`);
      return;
    }
    const checkIn = formatDate(selectedDate);
    const nextDay = new Date(selectedDate);
    nextDay.setDate(nextDay.getDate() + 1);
    router.push(`/bookings?villa=${encodeURIComponent(villa)}&checkIn=${checkIn}&checkOut=${formatDate(nextDay)}`);
  }

  function changeMonth(direction: -1 | 1) {
    const next = new Date(selectedYear, selectedMonth + direction, 1);
    setSelectedMonth(next.getMonth());
    setSelectedYear(next.getFullYear());
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-sm sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800 sm:text-3xl">Availability Calendar</h1>
          <p className="mt-1 text-xs text-slate-500 sm:mt-2 sm:text-base">Track bookings and occupancy across all three villas.</p>
        </div>
        <div className="flex items-center justify-center gap-3">
          <button onClick={() => changeMonth(-1)} className="flex h-10 w-10 items-center justify-center rounded-xl border text-slate-700 hover:bg-slate-50" aria-label="Previous Month"><ChevronLeft size={18} /></button>
          <h2 className="min-w-[180px] text-center text-base font-bold text-slate-800 sm:text-2xl">{months[selectedMonth]} {selectedYear}</h2>
          <button onClick={() => changeMonth(1)} className="flex h-10 w-10 items-center justify-center rounded-xl border text-slate-700 hover:bg-slate-50" aria-label="Next Month"><ChevronRight size={18} /></button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-4">
        <div className="xl:col-span-3">
          {loading ? <div className="flex h-[400px] items-center justify-center rounded-2xl bg-white shadow-sm"><p className="text-slate-500">Loading availability...</p></div> :
            <CalendarGrid month={selectedMonth} year={selectedYear} bookings={bookings} villas={villas} onSelectDay={setSelectedDate} />}
        </div>
        <div className="space-y-4">
          <BookingDrawer selectedDate={selectedDate} villas={villas} bookings={selectedBookings} />
          {selectedDate && <div className="rounded-2xl bg-white p-4 shadow-sm sm:p-6">
            <h3 className="mb-3 text-sm font-semibold text-slate-800 sm:text-lg">Quick Actions</h3>
            <p className="mb-3 text-xs text-slate-500">Occupied today: {occupiedToday} of {villas.length}</p>
            <div className="space-y-2.5">
              {villas.map((villa, index) => <button key={villa} onClick={() => createBooking(villa)} className={`w-full rounded-xl px-4 py-3 text-sm font-medium text-white ${["bg-emerald-600 hover:bg-emerald-700", "bg-blue-600 hover:bg-blue-700", "bg-violet-600 hover:bg-violet-700"][index]}`}>Book {villa}</button>)}
            </div>
          </div>}
        </div>
      </div>
    </div>
  );
}
