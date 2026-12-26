"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";

import { db } from "@/app/lib/firebase";



import DashboardHeader from "./components/DashboardHeader";
import StatsCards from "./components/StatsCards";
import RevenueChart from "./components/RevenueChart";
import ActivityCard from "./components/ActivityCard";
import PaymentSummary from "./components/PaymentSummary";

import { Booking } from "@/app/types/booking";

interface Activity {
  type: "checkin" | "checkout";
  guest: string;
  villa: string;
  date: string;
}

export default function DashboardPage() {
  

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [filter, setFilter] = useState<"month" | "year" | "all">("month");
  const [totalBookings, setTotalBookings] = useState(0);
  const [totalGuests, setTotalGuests] = useState(0);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [advanceReceived, setAdvanceReceived] = useState(0);
  const [pendingBalance, setPendingBalance] = useState(0);

  const [villaOccupancy, setVillaOccupancy] = useState([
    { name: "Green Wood Villa", occupied: false },
    { name: "Mountain Villa", occupied: false },
    { name: "Infinity Villa", occupied: false },
  ]);

  const [activities, setActivities] = useState<Activity[]>([]);
  const [todayBalanceDue, setTodayBalanceDue] = useState<Booking[]>([]);
  const [monthlyRevenue, setMonthlyRevenue] = useState<number[]>(
    new Array(12).fill(0)
  );

  function loadDashboardFromData(data: Booking[]) {

    setBookings(data);

    const now = new Date();
const currentMonth = now.getMonth();
const currentYear = now.getFullYear();
const filteredData = data.filter((booking) => {
  if (booking.status === "Cancelled") return false;
  if (!booking.checkIn) return false;

  const checkIn = new Date(booking.checkIn);

  switch (filter) {
    case "month":
      return (
        checkIn.getMonth() === currentMonth &&
        checkIn.getFullYear() === currentYear
      );

    case "year":
      return checkIn.getFullYear() === currentYear;

    case "all":
      return true;
  }
});
const uniqueReservations = new Map<string, Booking>();
    filteredData.forEach((booking) => {
      const key = booking.bookingGroupId || booking.id;
      if (!uniqueReservations.has(key)) uniqueReservations.set(key, booking);
    });
    setTotalBookings(uniqueReservations.size);
    setTotalGuests([...uniqueReservations.values()].reduce((sum, booking) => {
      const adults = Number((booking as Booking & { adults?: number }).adults);
      const children = Number((booking as Booking & { children?: number }).children);
      const savedGuestTotal = Number(booking.guests) || 0;
      return sum + (Number.isFinite(adults) || Number.isFinite(children)
        ? (Number.isFinite(adults) ? adults : 0) + (Number.isFinite(children) ? children : 0)
        : savedGuestTotal);
    }, 0));

    setTotalRevenue(
  filteredData.reduce((sum, booking) => sum + (booking.totalAmount || 0), 0)
);

setAdvanceReceived(
  filteredData.reduce((sum, booking) => sum + (booking.advancePaid || 0), 0)
);

setPendingBalance(
  filteredData.reduce((sum, booking) => sum + (booking.balanceAmount || 0), 0)
);

    const revenue = new Array(12).fill(0);

    filteredData.forEach((booking) => {
      if (!booking.checkIn) return;

      const date = new Date(booking.checkIn);

      if (isNaN(date.getTime())) return;

      revenue[date.getMonth()] += booking.totalAmount || 0;
    });

    setMonthlyRevenue(revenue);

    

const today = `${now.getFullYear()}-${String(
  now.getMonth() + 1
).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

const currentHour = now.getHours();

const CHECK_OUT_HOUR = 11;

    setVillaOccupancy(["Green Wood Villa", "Mountain Villa", "Infinity Villa"].map((name) => ({
      name,
      occupied: data.some((booking) =>
        booking.status !== "Cancelled" &&
        (
          booking.villa === name ||
          booking.villa === "All Villas" ||
          booking.villa === "Both Villas" ||
          (booking.villa === "Rain Paradise" && name === "Green Wood Villa") ||
          (booking.villa === "Rain Heaven" && name === "Mountain Villa")
        ) &&
        booking.checkIn <= today &&
        (booking.checkOut > today || (booking.checkOut === today && currentHour < CHECK_OUT_HOUR))
      ),
    })));

    const activityList: Activity[] = [];
    const balanceDueToday: Booking[] = [];
    data.forEach((booking) => {
      if (
  booking.status === "Confirmed" &&
  booking.checkIn <= today &&
booking.checkOut >= today &&
booking.balanceAmount > 0
) {
  balanceDueToday.push(booking);
}
      if (booking.status !== "Confirmed") return;

      if (booking.checkIn === today) {
        activityList.push({
          type: "checkin",
          guest: booking.customerName,
          villa: booking.villa,
          date: booking.checkIn,
        });
      }

      if (booking.checkOut === today) {
        activityList.push({
          type: "checkout",
          guest: booking.customerName,
          villa: booking.villa,
          date: booking.checkOut,
        });
      }
    });

    setActivities(activityList);
    setTodayBalanceDue(balanceDueToday);
  }

  useEffect(() => {
    let active = true;
    const unsubscribe = onSnapshot(collection(db, "bookings"), (snapshot) => {
      if (!active) return;
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<Booking, "id">),
      }));
      // Reuse the dashboard calculations with the latest live Firestore values.
      void loadDashboardFromData(data);
    });
    return () => { active = false; unsubscribe(); };
  }, [filter]);

  return (
  <div className="mx-auto max-w-7xl space-y-5 sm:space-y-8 px-3 py-3 sm:px-6 sm:py-4">

      

          <DashboardHeader
  todayBalanceDue={todayBalanceDue}
  filter={filter}
  onFilterChange={setFilter}
/>

          <StatsCards
            totalBookings={totalBookings}
            totalGuests={totalGuests}
            totalRevenue={totalRevenue}
            advanceReceived={advanceReceived}
            pendingBalance={pendingBalance}
            villaOccupancy={villaOccupancy}
          />

          <RevenueChart
            revenueData={monthlyRevenue}
            totalRevenue={totalRevenue}
          />

          <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">

  <div className="lg:col-span-2">
    <ActivityCard activities={activities} />
  </div>

  <div>
    <PaymentSummary
      totalRevenue={totalRevenue}
      advanceReceived={advanceReceived}
      pendingBalance={pendingBalance}
    />
  </div>

</div>

        </div>
  );
}
