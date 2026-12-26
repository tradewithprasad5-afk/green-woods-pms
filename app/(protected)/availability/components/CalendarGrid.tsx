"use client";

import DayCell from "./DayCell";

interface Booking {
  id: string;
  customerName: string;
  villa: string;
  checkIn: string;
  checkOut: string;
  status: string;
}

interface CalendarGridProps {
  month: number;
  year: number;
  bookings: Booking[];
  villas: string[];
  onSelectDay?: (date: Date) => void;
}

const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function CalendarGrid({ month, year, bookings, villas, onSelectDay }: CalendarGridProps) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);

  function getBooking(villa: string, day: number) {
    const current = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return bookings.find((booking) => (booking.villa === villa || booking.villa === "All Villas" || booking.villa === "Both Villas" || (booking.villa === "Rain Paradise" && villa === "Green Wood Villa") || (booking.villa === "Rain Heaven" && villa === "Mountain Villa")) && booking.status !== "Cancelled" && current >= booking.checkIn && current < booking.checkOut);
  }

  return (
    <div className="overflow-hidden rounded-2xl sm:rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="grid grid-cols-7 bg-slate-100">
        {weekDays.map((day) => <div key={day} className="border-b py-2 text-center text-[10px] font-semibold text-slate-600 sm:p-4 sm:text-base">{day}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((day, index) => (
          <div key={index} className="min-h-[72px] border sm:min-h-[140px]">
            {day && <DayCell day={day} month={month} year={year} villaBookings={villas.map((villa) => ({ villa, booking: getBooking(villa, day) }))} onClick={() => onSelectDay?.(new Date(year, month, day))} />}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3 border-t bg-slate-50 p-3 sm:gap-6 sm:p-5">
        {villas.map((villa, index) => <div key={villa} className="flex items-center gap-2 text-xs font-medium sm:text-sm"><span className={`h-3 w-3 rounded-full ${["bg-emerald-600", "bg-blue-600", "bg-violet-600"][index]}`} />{villa}</div>)}
      </div>
    </div>
  );
}
