"use client";

import { CalendarDays, IndianRupee, Wallet, Hotel, Users } from "lucide-react";

interface Props {
  totalBookings: number;
  totalGuests: number;
  totalRevenue: number;
  advanceReceived: number;
  pendingBalance: number;
  villaOccupancy: Array<{ name: string; occupied: boolean }>;
}

export default function StatsCards({ totalBookings, totalGuests, totalRevenue, advanceReceived, pendingBalance, villaOccupancy }: Props) {
  const cards = [
    { title: "Bookings", value: totalBookings.toString(), subtitle: "Total reservations", icon: CalendarDays, iconBg: "bg-blue-100", iconColor: "text-blue-600" },
    { title: "Guests", value: totalGuests.toString(), subtitle: "Adults + children", icon: Users, iconBg: "bg-violet-100", iconColor: "text-violet-600" },
    { title: "Revenue", value: `₹${totalRevenue.toLocaleString("en-IN")}`, subtitle: "Total earnings", icon: IndianRupee, iconBg: "bg-green-100", iconColor: "text-green-600" },
    { title: "Advance", value: `₹${advanceReceived.toLocaleString("en-IN")}`, subtitle: "Received payments", icon: Wallet, iconBg: "bg-emerald-100", iconColor: "text-emerald-600" },
    { title: "Pending", value: `₹${pendingBalance.toLocaleString("en-IN")}`, subtitle: "Balance due", icon: Wallet, iconBg: "bg-orange-100", iconColor: "text-orange-600" },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => {
        const Icon = card.icon;
        return <div key={card.title} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 sm:text-xs">{card.title}</p>
              <h2 className="mt-2 whitespace-nowrap text-[clamp(1rem,1.35vw,1.5rem)] font-bold leading-tight tracking-tight text-slate-900 sm:mt-3">{card.value}</h2>
              <p className="mt-1.5 whitespace-normal text-[11px] leading-snug text-slate-400 sm:mt-3 sm:text-sm">{card.subtitle}</p>
            </div>
            <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 lg:h-12 lg:w-12 ${card.iconBg}`}><Icon className={`h-4 w-4 sm:h-5 sm:w-5 lg:h-6 lg:w-6 ${card.iconColor}`} /></div>
          </div>
        </div>;
      })}
      <div className="col-span-2 flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg lg:col-span-2 xl:col-span-2 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 sm:text-xs">Today&apos;s Occupancy</p>
            <div className="mt-3 space-y-2.5 sm:mt-5 sm:space-y-4">
              {villaOccupancy.map((villa) => <div key={villa.name} className="flex w-full min-w-0 flex-col items-start gap-1.5 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
                <span className="block w-full whitespace-normal break-normal text-xs font-medium leading-snug text-slate-700 sm:text-sm">{villa.name}</span>
                <span className={`inline-flex shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold sm:px-3 sm:py-1 sm:text-xs ${villa.occupied ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`}>{villa.occupied ? "🟢 Occupied" : "⚪ Available"}</span>
              </div>)}
            </div>
          </div>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-100 sm:h-12 sm:w-12 lg:h-14 lg:w-14"><Hotel className="h-4 w-4 text-indigo-600 sm:h-6 sm:w-6 lg:h-7 lg:w-7" /></div>
        </div>
      </div>
    </div>
  );
}
