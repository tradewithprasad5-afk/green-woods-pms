import { villas } from "./data";
import { AvailabilityResult } from "./types";

export async function checkAvailability(
  checkIn: Date,
  checkOut: Date
): Promise<AvailabilityResult[]> {
  const toDateOnly = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const query = new URLSearchParams({
    checkIn: toDateOnly(checkIn),
    checkOut: toDateOnly(checkOut),
  });
  const response = await fetch(`/api/agent-availability?${query.toString()}`, {
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || "Unable to check availability.");
  }

  const availability = new Map<string, AvailabilityResult>(
    (result.villas as AvailabilityResult[]).map((item) => [item.name, item])
  );
  return villas.map((villa) => ({
    ...villa,
    ...(availability.get(villa.name) || { available: false, booking: null }),
  }));
}
