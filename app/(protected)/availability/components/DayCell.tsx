"use client";

interface Props {
  day: number;
  month: number;
  year: number;
  villaBookings: Array<{ villa: string; booking?: any }>;
  onClick?: () => void;
}

const villaColors = ["bg-emerald-600", "bg-blue-600", "bg-violet-600"];

export default function DayCell({ day, month, year, villaBookings, onClick }: Props) {
  const today = new Date();
  const isToday = day === today.getDate() && month === today.getMonth() && year === today.getFullYear();

  return (
    <button onClick={onClick} className="h-full w-full p-1.5 sm:p-2 text-left transition hover:bg-slate-50">
      <div className={`mb-1 sm:mb-2 flex h-6 w-6 sm:h-9 sm:w-9 items-center justify-center rounded-full text-xs sm:text-lg font-bold ${isToday ? "bg-slate-900 text-white shadow-md" : "text-slate-800"}`}>{day}</div>
      <div className="space-y-0.5 sm:hidden">
        {villaBookings.map(({ villa, booking }, index) => booking && (
          <div key={villa} className={`rounded px-1 py-0.5 text-center text-[9px] font-semibold text-white ${villaColors[index]}`}>{["GW", "MV", "IV"][index]}</div>
        ))}
      </div>
      <div className="hidden space-y-1 sm:block">
        {villaBookings.map(({ villa, booking }, index) => booking && (
          <div key={villa} className={`rounded px-2 py-1 text-xs font-medium text-white ${villaColors[index]}`}>{villa}</div>
        ))}
      </div>
    </button>
  );
}
