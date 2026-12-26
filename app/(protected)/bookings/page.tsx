"use client";

import BookingModal from "./BookingModal";
import { useEffect, useState } from "react";
import BookingHeader from "./BookingHeader";
import BookingSearch from "./BookingSearch";
import BookingTable from "./BookingTable";
import DeletePinDialog from "./DeletePinDialog";

import { Capacitor } from "@capacitor/core";
import {
  Filesystem,
  Directory,
} from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  writeBatch,
} from "firebase/firestore";

import { db } from "../../lib/firebase";

import {
  Booking,
  Customer,
} from "./bookingTypes";

/* ======================================================
   Types
====================================================== */

type EditableBooking = Booking & {
  sourceBookings?: Booking[];
};

/* ======================================================
   Helpers
====================================================== */

function normalizePhone(value?: string) {
  const digits = (value || "").replace(/\D/g, "");

  if (!digits) {
    return "";
  }

  return digits.length > 10
    ? digits.slice(-10)
    : digits;
}

function normalizeDate(value?: string) {
  if (!value) {
    return "";
  }

  const d = new Date(value);

  if (Number.isNaN(d.getTime())) {
    return value.trim();
  }

  return d.toISOString().slice(0, 10);
}

function createBookingGroupId() {
  return `group-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

function normalizeName(value?: string) {
  return (value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

const GREEN_WOODS_VILLAS = [
  "Green Wood Villa",
  "Mountain Villa",
  "Infinity Villa",
];

function villasForBooking(value?: string): string[] {
  const label = (value || "").trim();
  if (label === "Both Villas") return GREEN_WOODS_VILLAS.slice(0, 2);
  if (label === "All Villas") return [...GREEN_WOODS_VILLAS];
  if (label === "Rain Paradise") return ["Green Wood Villa"];
  if (label === "Rain Heaven") return ["Mountain Villa"];
  if (label.includes(" + ")) return label.split(" + ").map((part) => part.trim()).filter(Boolean);
  return label ? [label] : [];
}

/*
 * Find every Firestore booking belonging to the same stay.
 * This does NOT merge or delete Firestore documents. It is only
 * used so editing a grouped card always updates both villa records.
 */
function getRelatedStayBookings(
  target: Booking,
  allBookings: Booking[]
) {
  const targetName =
    normalizeName(target.customerName);

  const targetCheckIn =
    normalizeDate(target.checkIn);

  const targetCheckOut =
    normalizeDate(target.checkOut);

  return allBookings.filter((item) => {
    if (item.id === target.id) {
      return true;
    }

    /*
     * NEW bookings:
     * bookingGroupId is the authoritative identity for a
     * combined Both Villas reservation.
     */
    if (
      target.bookingGroupId &&
      item.bookingGroupId
    ) {
      return (
        target.bookingGroupId ===
        item.bookingGroupId
      );
    }

    /*
     * Never use phone number alone to decide that two bookings
     * are the same stay.
     *
     * Different guests can share one mobile number:
     * test1 / test2 / test3 -> same phone.
     */
    if (
      normalizeDate(item.checkIn) !==
        targetCheckIn ||
      normalizeDate(item.checkOut) !==
        targetCheckOut
    ) {
      return false;
    }

    /*
     * Legacy fallback:
     * customerId by itself is NOT enough because older records may
     * have reused one customer record for multiple guests sharing
     * the same mobile number.
     *
     * Require customerId + exact guest name when both exist.
     */
    const itemName =
      normalizeName(item.customerName);

    if (
      target.customerId &&
      item.customerId
    ) {
      return (
        target.customerId ===
          item.customerId &&
        Boolean(
          targetName &&
          itemName &&
          targetName === itemName
        )
      );
    }

    /*
     * Older records without customerId use exact guest name.
     */
    return Boolean(
      targetName &&
      itemName &&
      targetName === itemName
    );
  });
}

/* ======================================================
   Component
====================================================== */

export default function BookingsPage() {
  /* ==========================================
     Lists
  ========================================== */

  const [bookings, setBookings] =
    useState<Booking[]>([]);

  const [customers, setCustomers] =
    useState<Customer[]>([]);

  /* ==========================================
     UI
  ========================================== */

  const [loading, setLoading] =
    useState(true);

  const [
    showDeleteDialog,
    setShowDeleteDialog,
  ] = useState(false);

  const [
    bookingToDelete,
    setBookingToDelete,
  ] = useState<Booking | null>(null);

  const [showForm, setShowForm] =
    useState(false);

  const [editingId, setEditingId] =
    useState<string | null>(null);

  const [editingCombined, setEditingCombined] =
    useState(false);

  const [search, setSearch] =
    useState("");

  const [filter, setFilter] =
    useState<
      "all" | "consent" | "pending"
    >("all");

  /* ==========================================
     Customer Information
  ========================================== */

  const [customerId, setCustomerId] =
    useState("");

  const [customerName, setCustomerName] =
    useState("");

  const [phone, setPhone] =
    useState("");

  const [email, setEmail] =
    useState("");

  const [address, setAddress] =
    useState("");

  /* ==========================================
     Booking Information
  ========================================== */

  const [villa, setVilla] =
    useState("Green Wood Villa");

  const [
    rainParadiseAmount,
    setRainParadiseAmount,
  ] = useState("");

  const [
    rainHeavenAmount,
    setRainHeavenAmount,
  ] = useState("");

  const [
    infinityVillaAmount,
    setInfinityVillaAmount,
  ] = useState("");

  const [checkIn, setCheckIn] =
    useState("");

  const [checkOut, setCheckOut] =
    useState("");

  const [guests, setGuests] =
    useState(1);

  /* ==========================================
     Payment Information
  ========================================== */

  const [
    totalAmount,
    setTotalAmount,
  ] = useState("");

  const [
    advancePaid,
    setAdvancePaid,
  ] = useState("");

  const [
    balanceAmount,
    setBalanceAmount,
  ] = useState(0);

  const [status, setStatus] =
    useState("Confirmed");

  const [bookingSource, setBookingSource] =
    useState("Phone Call");

  /* ==========================================
     Both Villas Total
  ========================================== */

  useEffect(() => {
    if (villa !== "Both Villas" && villa !== "All Villas") {
      return;
    }

    const paradise =
      rainParadiseAmount.trim() === ""
        ? 0
        : Number(rainParadiseAmount);

    const heaven =
      rainHeavenAmount.trim() === ""
        ? 0
        : Number(rainHeavenAmount);

    const infinity =
      villa === "All Villas" && infinityVillaAmount.trim() !== ""
        ? Number(infinityVillaAmount)
        : 0;

    const combinedTotal =
      (Number.isFinite(paradise) ? paradise : 0) +
      (Number.isFinite(heaven) ? heaven : 0) +
      (Number.isFinite(infinity) ? infinity : 0);

    setTotalAmount(
      String(combinedTotal)
    );
  }, [
    villa,
    rainParadiseAmount,
    rainHeavenAmount,
    infinityVillaAmount,
  ]);

  /* ==========================================
     Auto Balance
  ========================================== */

  useEffect(() => {
    const total =
      totalAmount.trim() === ""
        ? 0
        : Number(totalAmount);

    const advance =
      advancePaid.trim() === ""
        ? 0
        : Number(advancePaid);

    if (
      Number.isFinite(total) &&
      Number.isFinite(advance)
    ) {
      setBalanceAmount(
        total - advance
      );
    } else {
      setBalanceAmount(0);
    }
  }, [
    totalAmount,
    advancePaid,
  ]);

  /* ==========================================
     Reset Form
  ========================================== */

  function resetForm() {
    setEditingId(null);
    setEditingCombined(false);

    setCustomerId("");

    setCustomerName("");

    setPhone("");

    setEmail("");

    setAddress("");

    setVilla("Green Wood Villa");

    setRainParadiseAmount("");

    setRainHeavenAmount("");

    setInfinityVillaAmount("");

    setCheckIn("");

    setCheckOut("");

    setGuests(1);

    setTotalAmount("");

    setAdvancePaid("");

    setBalanceAmount(0);

    setStatus("Confirmed");
    setBookingSource("Phone Call");
  }

  /* ==========================================
     Load Bookings
  ========================================== */

  async function loadBookings() {
    try {
      setLoading(true);

      const snapshot =
        await getDocs(
          collection(db, "bookings")
        );

      const data =
        snapshot.docs.map(
          (bookingDoc) => ({
            id: bookingDoc.id,
            ...bookingDoc.data(),
          })
        ) as Booking[];

      setBookings(data);
    } catch (error) {
      console.error(
        "Error loading bookings:",
        error
      );
    } finally {
      setLoading(false);
    }
  }

  /* ==========================================
     Load Customers
  ========================================== */

  async function loadCustomers() {
    try {
      const snapshot =
        await getDocs(
          collection(db, "customers")
        );

      const data =
        snapshot.docs.map(
          (customerDoc) => ({
            id: customerDoc.id,
            ...customerDoc.data(),
          })
        ) as Customer[];

      setCustomers(data);
    } catch (error) {
      console.error(
        "Error loading customers:",
        error
      );
    }
  }

  /* ==========================================
     Find Customer By Phone
  ========================================== */

  function findCustomerByPhone(
    phoneNumber: string,
    excludeCustomerId?: string,
    guestName?: string
  ) {
    const normalized =
      normalizePhone(phoneNumber);

    if (!normalized) {
      return undefined;
    }

    /*
     * A phone number is not a unique guest identity.
     *
     * Example:
     * test1, test2 and test3 may all use 9527249988.
     *
     * For new bookings we therefore use phone matching only
     * to find an existing customer when there is no active
     * customer identity to preserve.
     *
     * During editing, exclude the booking's current customer
     * so we never replace the name being edited with another
     * guest who happens to share the same phone number.
     */
    return customers.find(
      (customer) => {
        if (
          excludeCustomerId &&
          customer.id === excludeCustomerId
        ) {
          return false;
        }

        const samePhone =
          normalizePhone(customer.phone || "") === normalized;
        const sameGuestName =
          Boolean(guestName) &&
          normalizeName(customer.name) === normalizeName(guestName);
        return samePhone && sameGuestName;
      }
    );
  }

  /* ==========================================
     Auto Fill Customer
  ========================================== */

  function searchCustomerByPhone(
    phoneNumber: string,
    guestName: string = customerName
  ) {
    if (
      phoneNumber.trim() === ""
    ) {
      /*
       * Do not erase the guest name while the user is
       * temporarily editing the phone field.
       */
      setCustomerId("");
      setEmail("");
      setAddress("");
      return;
    }

    /*
     * IMPORTANT:
     * Do not auto-change the guest name based only on phone.
     *
     * Multiple guests are allowed to share one mobile number.
     * The name entered by the staff remains authoritative.
     *
     * We still use the phone lookup for customer details,
     * but never overwrite customerName automatically.
     */
    const customer =
      findCustomerByPhone(
        phoneNumber,
        undefined,
        guestName
      );

    if (customer) {
      setCustomerId(
        customer.id
      );

      setEmail(
        customer.email
      );

      setAddress(
        customer.address
      );
    } else {
      setCustomerId("");
      setEmail("");
      setAddress("");
    }
  }

  function handleCustomerNameChange(value: string) {
    setCustomerName(value);
    if (phone.trim()) searchCustomerByPhone(phone, value);
  }

  /* ==========================================
     Initial Load
  ========================================== */

  useEffect(() => {
    loadBookings();
    loadCustomers();
  }, []);

  useEffect(() => {
    if (
      typeof window ===
      "undefined"
    ) {
      return;
    }

    const params =
      new URLSearchParams(
        window.location.search
      );

    const villaParam =
      params.get("villa");

    const checkInParam =
      params.get("checkIn");

    const checkOutParam =
      params.get("checkOut");

    if (
      villaParam ||
      checkInParam
    ) {
      setShowForm(true);
    }

    if (villaParam) {
      setVilla(villaParam);
    }

    if (checkInParam) {
      setCheckIn(
        checkInParam
      );
    }

    if (checkOutParam) {
      setCheckOut(
        checkOutParam
      );
    }
  }, []);

  function handleVillaChange(nextVilla: string) {
    setVilla(nextVilla);
    setAdvancePaid("");
    setBalanceAmount(0);
    if (nextVilla !== "Both Villas" && nextVilla !== "All Villas") {
      setRainParadiseAmount("");
      setRainHeavenAmount("");
      setInfinityVillaAmount("");
      setTotalAmount("");
    } else if (nextVilla === "Both Villas") {
      setInfinityVillaAmount("");
    }
  }

  /* ==========================================
     Save Booking
  ========================================== */

  async function saveBooking() {
    /* ==========================================
       BASIC VALIDATION
    ========================================== */

    if (
      !customerName.trim()
    ) {
      alert(
        "Customer Name is required."
      );
      return;
    }

    if (!phone.trim()) {
      alert(
        "Phone Number is required."
      );
      return;
    }

    if (normalizePhone(phone).length !== 10) {
      alert("Enter a valid 10-digit mobile number.");
      return;
    }

    if (!Number.isInteger(guests) || guests < 1) {
      alert("Total guests must be at least 1.");
      return;
    }

    if (!checkIn) {
      alert(
        "Select Check In Date."
      );
      return;
    }

    if (!checkOut) {
      alert(
        "Select Check Out Date."
      );
      return;
    }

    if (
      new Date(checkOut) <=
      new Date(checkIn)
    ) {
      alert(
        "Check Out Date must be after Check In Date."
      );
      return;
    }

    /* ==========================================
       PAYMENT VALUES

       Empty = 0

       Confirmed + ₹0 + ₹0 is valid.
    ========================================== */

    const finalTotalAmount =
      totalAmount.trim() === ""
        ? 0
        : Number(totalAmount);

    const finalAdvancePaid =
      advancePaid.trim() === ""
        ? 0
        : Number(advancePaid);

    const finalBalanceAmount =
      finalTotalAmount -
      finalAdvancePaid;

    /* ==========================================
       PAYMENT VALIDATION
    ========================================== */

    if (
      !Number.isFinite(
        finalTotalAmount
      ) ||
      finalTotalAmount < 0
    ) {
      alert(
        "Total Amount cannot be negative."
      );
      return;
    }

    if (
      !Number.isFinite(
        finalAdvancePaid
      ) ||
      finalAdvancePaid < 0
    ) {
      alert(
        "Advance Paid cannot be negative."
      );
      return;
    }

    if (
      finalAdvancePaid >
      finalTotalAmount
    ) {
      alert(
        "Advance Paid cannot exceed Total Amount."
      );
      return;
    }

    /* ==========================================
       BOTH VILLAS AMOUNTS
    ========================================== */

    let paradiseAmount = 0;
    let heavenAmount = 0;
    let infinityAmount = 0;

    if (
      villa === "Both Villas" || villa === "All Villas"
    ) {
      paradiseAmount =
        rainParadiseAmount.trim() ===
        ""
          ? 0
          : Number(
              rainParadiseAmount
            );

      heavenAmount =
        rainHeavenAmount.trim() ===
        ""
          ? 0
          : Number(
              rainHeavenAmount
            );

      if (
        !Number.isFinite(
          paradiseAmount
        ) ||
        paradiseAmount < 0
      ) {
        alert(
          "Rain Paradise amount cannot be negative."
        );
        return;
      }

      if (
        !Number.isFinite(
          heavenAmount
        ) ||
        heavenAmount < 0
      ) {
        alert(
          "Rain Heaven amount cannot be negative."
        );
        return;
      }

      infinityAmount =
        villa === "All Villas" && infinityVillaAmount.trim() !== ""
          ? Number(infinityVillaAmount)
          : 0;

      if (!Number.isFinite(infinityAmount) || infinityAmount < 0) {
        alert("Infinity Villa amount cannot be negative.");
        return;
      }

      const combinedVillaTotal =
        paradiseAmount +
        heavenAmount +
        infinityAmount;

      if (
        finalAdvancePaid >
        combinedVillaTotal
      ) {
        alert(
          "Advance Paid cannot exceed the combined villa total."
        );
        return;
      }

      if (
        finalTotalAmount !==
        combinedVillaTotal
      ) {
        alert(
          "Total Amount must equal Rain Paradise Amount + Rain Heaven Amount."
        );
        return;
      }
    }

    try {
      /* ==========================================
         FIND CUSTOMER
      ========================================== */

      let finalCustomerId =
        customerId;

      const existingCustomer =
        editingId
          ? undefined
          : findCustomerByPhone(phone, undefined, customerName);

      if (
        existingCustomer
      ) {
        finalCustomerId =
          existingCustomer.id;
      }

      /* ==========================================
         EDIT EXISTING BOOKING
      ========================================== */

      if (editingId) {
        const existingBooking =
          bookings.find(
            (item) =>
              item.id === editingId
          ) as EditableBooking | undefined;

        if (!existingBooking) {
          alert(
            "Booking not found."
          );
          return;
        }

        if (status !== "Cancelled") {
          const currentStayIds = new Set(
            existingBooking.bookingGroupId
              ? bookings.filter((item) => item.bookingGroupId === existingBooking.bookingGroupId).map((item) => item.id)
              : getRelatedStayBookings(existingBooking, bookings).map((item) => item.id)
          );
          const requestedEditVillas = villa === "All Villas"
            ? GREEN_WOODS_VILLAS
            : villa === "Both Villas"
              ? GREEN_WOODS_VILLAS.slice(0, 2)
              : [villa];
          const conflict = bookings.find((item) => {
            if (currentStayIds.has(item.id) || item.status === "Cancelled") return false;
            const inDate = normalizeDate(item.checkIn);
            const outDate = normalizeDate(item.checkOut);
            if (!inDate || !outDate) return false;
            if (!(normalizeDate(checkIn) < outDate && normalizeDate(checkOut) > inDate)) return false;
            return requestedEditVillas.some((name) => villasForBooking(item.villa).includes(name));
          });
          if (conflict) {
            const conflictVilla = villasForBooking(conflict.villa).find((name) => requestedEditVillas.includes(name)) || conflict.villa;
            alert(`${conflictVilla} is already reserved for some or all of the selected dates. The existing booking was not changed.`);
            return;
          }
        }

        const relatedStayBookings =
          getRelatedStayBookings(
            existingBooking,
            bookings
          );

        const passedSourceBookings =
          existingBooking.sourceBookings ||
          [];

        const sourceBookings =
          passedSourceBookings.length > 0
            ? passedSourceBookings
            : relatedStayBookings;

        const uniqueSourceBookings =
          Array.from(
            new Map(
              sourceBookings.map((item) => [
                item.id,
                item,
              ])
            ).values()
          );

        const isCombinedBooking =
          uniqueSourceBookings.length >= 2 ||
          existingBooking.villa.includes(
            " + "
          ) ||
          uniqueSourceBookings.some(
            (item) =>
              item.villa === "Both Villas"
          );

        /* ==========================================
           COMBINED BOTH VILLAS EDIT
        ========================================== */

        if (isCombinedBooking) {
          if (villa !== "Both Villas" && villa !== "All Villas") {
            alert("This is a combined booking. Keep the same combined villa selection while editing.");
            return;
          }

          const selectedVillaNames = villa === "All Villas"
            ? GREEN_WOODS_VILLAS
            : GREEN_WOODS_VILLAS.slice(0, 2);
          const amountByVilla: Record<string, number> = {
            "Green Wood Villa": paradiseAmount,
            "Mountain Villa": heavenAmount,
            "Infinity Villa": infinityAmount,
          };

          const sourceByVilla = selectedVillaNames.map((name) =>
            uniqueSourceBookings.find((item) => villasForBooking(item.villa).includes(name))
          );

          if (sourceByVilla.some((item) => !item)) {
            alert("One or more villa booking records could not be found. The booking was not changed.");
            return;
          }

          const repairGroupId =
            existingBooking.bookingGroupId ||
            uniqueSourceBookings.find((item) => item.bookingGroupId)?.bookingGroupId ||
            createBookingGroupId();

          const batch = writeBatch(db);
          let allocatedAdvance = 0;
          selectedVillaNames.forEach((villaName, index) => {
            const amount = amountByVilla[villaName] || 0;
            const villaAdvance = index === selectedVillaNames.length - 1
              ? finalAdvancePaid - allocatedAdvance
              : finalTotalAmount > 0
                ? Math.round((finalAdvancePaid * amount) / finalTotalAmount)
                : 0;
            allocatedAdvance += villaAdvance;

            const source = sourceByVilla[index]!;
            batch.update(doc(db, "bookings", source.id), {
              customerId: finalCustomerId,
              customerName: customerName.trim(),
              phone: normalizePhone(phone),
              villa: villaName,
              checkIn,
              checkOut,
              guests,
              totalAmount: amount,
              advancePaid: villaAdvance,
              balanceAmount: amount - villaAdvance,
              status,
              bookingSource,
              bookingGroupId: repairGroupId,
            });
          });
          await batch.commit();
        }

        /* ==========================================
           SINGLE VILLA EDIT
        ========================================== */

        else {
          const bookingData = {
            customerId:
              finalCustomerId,

            customerName:
              customerName.trim(),

            phone:
              normalizePhone(
                phone
              ),

            villa,

            checkIn,

            checkOut,

            guests,

            totalAmount:
              finalTotalAmount,

            advancePaid:
              finalAdvancePaid,

            balanceAmount:
              finalBalanceAmount,

            status,
            bookingSource,

            ...(existingBooking.bookingGroupId
              ? {
                  bookingGroupId:
                    existingBooking.bookingGroupId,
                }
              : {}),
          };

          await updateDoc(
            doc(
              db,
              "bookings",
              editingId
            ),
            bookingData
          );
        }

        /* ==========================================
           UPDATE CUSTOMER AFTER EDIT
        ========================================== */

        if (
          existingCustomer
        ) {
          await updateDoc(
            doc(
              db,
              "customers",
              existingCustomer.id
            ),
            {
              name:
                customerName.trim(),

              phone:
                normalizePhone(
                  phone
                ),

              email,

              address,

              lastStay:
                checkOut,
            }
          );
        } else if (
          finalCustomerId
        ) {
          try {
            await updateDoc(
              doc(
                db,
                "customers",
                finalCustomerId
              ),
              {
                name:
                  customerName.trim(),

                phone:
                  normalizePhone(
                    phone
                  ),

                email,

                address,

                lastStay:
                  checkOut,
              }
            );
          } catch {
            /* Customer document may not exist. */
          }
        }
      }

      /* ==========================================
         CREATE NEW BOOKING
      ========================================== */

      else {
        /* ==========================================
           LOAD EXISTING BOOKINGS
        ========================================== */

        const bookingSnapshot =
          await getDocs(
            collection(
              db,
              "bookings"
            )
          );

        const requestedVillas =
          villa === "Both Villas"
            ? GREEN_WOODS_VILLAS.slice(0, 2)
            : villa === "All Villas"
              ? [...GREEN_WOODS_VILLAS]
              : [villa];

        const normalizedCheckIn =
          normalizeDate(
            checkIn
          );

        const normalizedCheckOut =
          normalizeDate(
            checkOut
          );

        if (status !== "Cancelled") {
          const conflictingBooking: any = bookingSnapshot.docs
            .map((bookingDoc) => ({
              id: bookingDoc.id,
              ...bookingDoc.data(),
            }))
            .find((item: any) => {
              if (item.status === "Cancelled") return false;
              const existingIn = normalizeDate(item.checkIn);
              const existingOut = normalizeDate(item.checkOut);
              if (!existingIn || !existingOut) return false;
              const datesOverlap =
                normalizedCheckIn < existingOut &&
                normalizedCheckOut > existingIn;
              if (!datesOverlap) return false;
              const occupiedVillas = villasForBooking(item.villa);
              return requestedVillas.some((name) => occupiedVillas.includes(name));
            });

          if (conflictingBooking) {
            const conflictVilla = villasForBooking(conflictingBooking.villa)
              .find((name) => requestedVillas.includes(name)) || conflictingBooking.villa;
            alert(`${conflictVilla} is already reserved for some or all of the selected dates. Please choose different dates or villas.`);
            return;
          }
        }

        /* ==========================================
           CUSTOMER
        ========================================== */

        if (
          existingCustomer
        ) {
          finalCustomerId =
            existingCustomer.id;

          await updateDoc(
            doc(
              db,
              "customers",
              existingCustomer.id
            ),
            {
              name:
                customerName.trim(),

              phone:
                normalizePhone(
                  phone
                ),

              email,

              address,

              totalBookings:
                (existingCustomer.totalBookings ||
                  0) + 1,

              totalSpent:
                (existingCustomer.totalSpent ||
                  0) +
                finalTotalAmount,

              lastStay:
                checkOut,
            }
          );
        } else {
          const customerRef =
            await addDoc(
              collection(
                db,
                "customers"
              ),
              {
                name:
                  customerName.trim(),

                phone:
                  normalizePhone(
                    phone
                  ),

                email,

                address,

                totalBookings: 1,

                totalSpent:
                  finalTotalAmount,

                lastStay:
                  checkOut,
              }
            );

          finalCustomerId =
            customerRef.id;
        }

        /* ==========================================
           BOOKING NUMBERS
        ========================================== */

        /*
         * Reuse the first available RV-#### serial number.
         * Existing booking numbers are never renumbered.
         */
        const usedBookingNumbers = new Set<number>();

        bookingSnapshot.docs.forEach((bookingDoc) => {
          const value =
            bookingDoc.data()?.bookingNumber;

          if (typeof value !== "string") {
            return;
          }

          const match =
            value.trim().match(/^GW-(\d+)$/i);

          if (!match) {
            return;
          }

          const number = Number(match[1]);

          if (
            Number.isInteger(number) &&
            number > 0
          ) {
            usedBookingNumbers.add(number);
          }
        });

        let nextBookingSerial = 1;

        while (
          usedBookingNumbers.has(
            nextBookingSerial
          )
        ) {
          nextBookingSerial += 1;
        }

        const firstBookingNumber =
          `GW-${String(
            nextBookingSerial
          ).padStart(4, "0")}`;

        let secondBookingSerial =
          nextBookingSerial + 1;

        while (
          usedBookingNumbers.has(
            secondBookingSerial
          )
        ) {
          secondBookingSerial += 1;
        }

        const secondBookingNumber =
          `GW-${String(
            secondBookingSerial
          ).padStart(4, "0")}`;

        let thirdBookingSerial = secondBookingSerial + 1;
        while (usedBookingNumbers.has(thirdBookingSerial)) {
          thirdBookingSerial += 1;
        }
        const thirdBookingNumber =
          `GW-${String(thirdBookingSerial).padStart(4, "0")}`;

        const bookingGroupId =
          createBookingGroupId();

        /* ==========================================
           COMBINED TWO- OR THREE-VILLA BOOKING
        ========================================== */

        if (villa === "Both Villas" || villa === "All Villas") {
          const requestedAmounts = villa === "All Villas"
            ? [paradiseAmount, heavenAmount, infinityAmount]
            : [paradiseAmount, heavenAmount];

          const requestedNames = villa === "All Villas"
            ? GREEN_WOODS_VILLAS
            : GREEN_WOODS_VILLAS.slice(0, 2);

          const bookingNumbers = [
            firstBookingNumber,
            secondBookingNumber,
            thirdBookingNumber,
          ];

          const batch = writeBatch(db);
          let allocatedAdvance = 0;

          requestedNames.forEach((villaName, index) => {
            const villaAdvance = index === requestedNames.length - 1
              ? finalAdvancePaid - allocatedAdvance
              : finalTotalAmount > 0
                ? Math.round((finalAdvancePaid * requestedAmounts[index]) / finalTotalAmount)
                : 0;

            allocatedAdvance += villaAdvance;

            batch.set(doc(collection(db, "bookings")), {
              bookingNumber: bookingNumbers[index],
              bookingGroupId,
              customerId: finalCustomerId,
              customerName: customerName.trim(),
              phone: normalizePhone(phone),
              villa: villaName,
              checkIn,
              checkOut,
              guests,
              totalAmount: requestedAmounts[index],
              advancePaid: villaAdvance,
              balanceAmount: requestedAmounts[index] - villaAdvance,
              status,
              bookingSource,
              consentStatus: "Pending",
            });
          });
          await batch.commit();
        }

        /* ==========================================
           SINGLE VILLA
        ========================================== */

        else {
          await addDoc(
            collection(
              db,
              "bookings"
            ),
            {
              bookingNumber:
                firstBookingNumber,

              bookingGroupId,

              customerId:
                finalCustomerId,

              customerName:
                customerName.trim(),

              phone:
                normalizePhone(
                  phone
                ),

              villa,

              checkIn,

              checkOut,

              guests,

              totalAmount:
                finalTotalAmount,

              advancePaid:
                finalAdvancePaid,

              balanceAmount:
                finalBalanceAmount,

              status,
              bookingSource,

              consentStatus:
                "Pending",
            }
          );
        }
      }

      /* ==========================================
         RELOAD DATA
      ========================================== */

      await loadBookings();

      await loadCustomers();

      resetForm();

      setShowForm(false);

      alert(
        editingId
          ? "Booking updated successfully."
          : "Booking created successfully."
      );
    } catch (error) {
      console.error(
        "Error saving booking:",
        error
      );

      const firebaseError = error as { code?: string; message?: string };
      const detail = firebaseError?.code
        ? `${firebaseError.code}: ${firebaseError.message || "Database request failed"}`
        : firebaseError?.message || "Unknown error";
      alert(`Unable to save booking. ${detail}`);
    }
  }

  /* ==========================================
     Edit Booking
  ========================================== */

  function editBooking(
    booking: Booking
  ) {
    const editableBooking =
      booking as EditableBooking;

    setEditingId(
      editableBooking.id
    );

    setCustomerId(
      editableBooking.customerId
    );

    setCustomerName(
      editableBooking.customerName
    );

    /* ==========================================
       SOURCE BOOKINGS
    ========================================== */

    const passedSourceBookings =
      editableBooking.sourceBookings ||
      [];

    const relatedStayBookings =
      getRelatedStayBookings(
        editableBooking,
        bookings
      );

    /* Prefer the grouped source records when
     * BookingTable supplies them. Otherwise derive
     * the complete stay directly from Firestore data
     * already loaded in this page. */
    const sourceBookings =
      passedSourceBookings.length > 0
        ? passedSourceBookings
        : relatedStayBookings;

    const effectiveSourceBookings =
      Array.from(
        new Map(
          (sourceBookings.length > 0
            ? sourceBookings
            : [editableBooking]
          ).map((item) => [item.id, item])
        ).values()
      );

    /* ==========================================
       DETECT BOTH VILLAS
    ========================================== */

    const hasParadise =
      effectiveSourceBookings.some(
        (item) =>
          (item.villa === "Green Wood Villa" || item.villa === "Rain Paradise")
      );

    const hasHeaven =
      effectiveSourceBookings.some(
        (item) =>
          (item.villa === "Mountain Villa" || item.villa === "Rain Heaven")
      );

    const hasBothLabel =
      effectiveSourceBookings.some(
        (item) =>
          item.villa === "Both Villas"
      );

    const isCombinedBooking =
      effectiveSourceBookings.length >= 2 &&
      ((hasParadise && hasHeaven) ||
        (hasBothLabel && hasHeaven));

    setEditingCombined(isCombinedBooking);

    /* ==========================================
       BOTH VILLAS EDIT
    ========================================== */

    if (
      isCombinedBooking
    ) {
      const paradiseBooking =
        effectiveSourceBookings.find(
          (item) =>
            item.villa === "Green Wood Villa" || item.villa === "Rain Paradise"
        ) ||
        effectiveSourceBookings.find(
          (item) =>
            item.villa === "Both Villas"
        );

      const heavenBooking =
        effectiveSourceBookings.find(
          (item) =>
            item.villa === "Mountain Villa" || item.villa === "Rain Heaven"
        );

      const infinityBooking =
        effectiveSourceBookings.find(
          (item) => item.villa === "Infinity Villa"
        );

      setVilla(
        effectiveSourceBookings.some((item) => item.villa === "Infinity Villa") ? "All Villas" : "Both Villas"
      );

      setRainParadiseAmount(
        paradiseBooking
          ? String(
              paradiseBooking.totalAmount ??
                0
            )
          : "0"
      );

      setRainHeavenAmount(
        heavenBooking
          ? String(
              heavenBooking.totalAmount ??
                0
            )
          : "0"
      );

      setInfinityVillaAmount(
        infinityBooking ? String(infinityBooking.totalAmount ?? 0) : "0"
      );

      const combinedTotal =
        effectiveSourceBookings.reduce(
          (sum, item) =>
            sum +
            Number(
              item.totalAmount || 0
            ),
          0
        );

      const combinedAdvance =
        effectiveSourceBookings.reduce(
          (sum, item) =>
            sum +
            Number(
              item.advancePaid || 0
            ),
          0
        );

      const combinedBalance =
        effectiveSourceBookings.reduce(
          (sum, item) =>
            sum +
            Number(
              item.balanceAmount || 0
            ),
          0
        );

      setTotalAmount(
        String(combinedTotal)
      );

      setAdvancePaid(
        String(combinedAdvance)
      );

      setBalanceAmount(
        combinedBalance
      );
    }

    /* ==========================================
       SINGLE VILLA EDIT
    ========================================== */

    else {
      setVilla(
        editableBooking.villa === "Rain Paradise"
          ? "Green Wood Villa"
          : editableBooking.villa === "Rain Heaven"
            ? "Mountain Villa"
            : editableBooking.villa
      );

      if (
        (editableBooking.villa === "Green Wood Villa" || editableBooking.villa === "Rain Paradise")
      ) {
        setRainParadiseAmount(
          String(
            editableBooking.totalAmount ??
              0
          )
        );

        setRainHeavenAmount("");
      } else if (
        (editableBooking.villa === "Mountain Villa" || editableBooking.villa === "Rain Heaven")
      ) {
        setRainParadiseAmount("");

        setRainHeavenAmount(
          String(
            editableBooking.totalAmount ??
              0
          )
        );
      } else {
        setRainParadiseAmount("");

        setRainHeavenAmount("");
        setInfinityVillaAmount("");
      }

      setTotalAmount(
        String(
          editableBooking.totalAmount ??
            0
        )
      );

      setAdvancePaid(
        String(
          editableBooking.advancePaid ??
            0
        )
      );

      setBalanceAmount(
        Number(
          editableBooking.balanceAmount ??
            0
        )
      );
    }

    /* ==========================================
       COMMON DETAILS
    ========================================== */

    setCheckIn(
      editableBooking.checkIn
    );

    setCheckOut(
      editableBooking.checkOut
    );

    setGuests(
      editableBooking.guests
    );

    setStatus(
      editableBooking.status
    );

    setBookingSource((editableBooking as Booking & { bookingSource?: string }).bookingSource || "Phone Call");

    /* ==========================================
       CUSTOMER DETAILS
    ========================================== */

    const customer =
      customers.find(
        (c) =>
          c.id ===
          editableBooking.customerId
      );

    if (customer) {
      setPhone(
        customer.phone ||
          editableBooking.phone ||
          ""
      );

      setEmail(
        customer.email || ""
      );

      setAddress(
        customer.address || ""
      );
    } else {
      setPhone(
        editableBooking.phone || ""
      );

      setEmail("");

      setAddress("");
    }

    setShowForm(true);
  }

  /* ==========================================
     Consent Complete
  ========================================== */

  async function markConsentCompleted(id: string) {
    try {
      const target = bookings.find((item) => item.id === id);
      if (!target) {
        alert("Booking not found.");
        return;
      }

      const related = target.bookingGroupId
        ? bookings.filter((item) => item.bookingGroupId === target.bookingGroupId)
        : [target];

      const batch = writeBatch(db);
      related.forEach((item) => {
        batch.update(doc(db, "bookings", item.id), {
          consentStatus: "Completed",
        });
      });
      await batch.commit();

      const relatedIds = new Set(related.map((item) => item.id));
      setBookings((prev) =>
        prev.map((booking) =>
          relatedIds.has(booking.id)
            ? { ...booking, consentStatus: "Completed" }
            : booking
        )
      );
    } catch (error) {
      console.error("Error updating consent:", error);
      alert("Unable to update consent status.");
    }
  }

  /* ==========================================
     Delete Booking
  ========================================== */

  function deleteBooking(
    booking: Booking
  ) {
    setBookingToDelete(
      booking
    );

    setShowDeleteDialog(
      true
    );
  }

  async function confirmDeleteBooking() {
    if (!bookingToDelete) {
      return;
    }

    try {
      /*
       * Both Villas bookings are stored as two Firestore
       * documents with the same bookingGroupId.
       *
       * Delete the complete grouped stay in one confirmation.
       * For older records without bookingGroupId, use the
       * existing stay-matching fallback.
       */
      const relatedBookings =
        getRelatedStayBookings(
          bookingToDelete,
          bookings
        );

      const bookingsToDelete =
        Array.from(
          new Map(
            [bookingToDelete, ...relatedBookings].map(
              (booking) => [booking.id, booking]
            )
          ).values()
        );

      const deleteBatch = writeBatch(db);
      bookingsToDelete.forEach((booking) => {
        deleteBatch.delete(doc(db, "bookings", booking.id));
      });
      await deleteBatch.commit();

      const snapshot =
        await getDocs(
          collection(
            db,
            "bookings"
          )
        );

      const remainingBookings =
        snapshot.docs
          .map(
            (bookingDoc) => ({
              id: bookingDoc.id,
              ...bookingDoc.data(),
            })
          )
          .filter(
            (booking: any) =>
              booking.customerId ===
              bookingToDelete.customerId
          );

      if (
        remainingBookings.length ===
        0
      ) {
        await deleteDoc(
          doc(
            db,
            "customers",
            bookingToDelete.customerId
          )
        );
      }

      await loadBookings();

      await loadCustomers();

      setBookingToDelete(
        null
      );

      setShowDeleteDialog(
        false
      );
    } catch (error) {
      console.error(
        "Error deleting booking:",
        error
      );

      alert(
        "Unable to delete booking."
      );
    }
  }

  /* ==========================================
     Filter Bookings
  ========================================== */

  const filteredBookings =
    bookings
      .filter((booking) => {
        const keyword =
          search
            .trim()
            .toLowerCase();

        const matchesSearch =
          booking.customerName
            .toLowerCase()
            .includes(keyword) ||
          booking.villa
            .toLowerCase()
            .includes(keyword) ||
          booking.status
            .toLowerCase()
            .includes(keyword) ||
          (
            booking.bookingNumber ||
            ""
          )
            .toLowerCase()
            .includes(keyword);

        const today =
          new Date();

        today.setHours(
          0,
          0,
          0,
          0
        );

        const checkInDate =
          new Date(
            booking.checkIn
          );

        checkInDate.setHours(
          0,
          0,
          0,
          0
        );

        const matchesFilter =
          filter === "all"
            ? true
            : filter ===
              "consent"
            ? booking.consentStatus !==
              "Completed"
            : checkInDate >=
              today;

        return (
          matchesSearch &&
          matchesFilter
        );
      })
      .sort(
        (a, b) =>
          new Date(
            a.checkIn
          ).getTime() -
          new Date(
            b.checkIn
          ).getTime()
      );

  /* ==========================================
     Send Consent
  ========================================== */

  async function sendConsent(
    booking: Booking
  ) {
    const editableBooking =
      booking as EditableBooking;

    const customer =
      customers.find(
        (c) =>
          c.id ===
          editableBooking.customerId
      );

    const mobile =
      normalizePhone(
        editableBooking.phone ||
          customer?.phone ||
          ""
      );

    if (!mobile) {
      alert(
        "Customer phone number not found."
      );
      return;
    }


    /*
     * Consent must use the exact stay represented by this booking.
     *
     * A genuine Both Villas reservation has one shared
     * bookingGroupId, so only those two source records are included.
     * A normal single-villa booking is never expanded just because
     * another guest shares the same phone/customer record.
     */
    const sourceBookings =
      editableBooking.bookingGroupId
        ? bookings.filter(
            (item) =>
              item.bookingGroupId ===
              editableBooking.bookingGroupId
          )
        : (
            editableBooking.sourceBookings &&
            editableBooking.sourceBookings.length > 0
          )
          ? editableBooking.sourceBookings
          : [editableBooking];

    const uniqueBookings =
      Array.from(
        new Map(
          sourceBookings.map(
            (item) => [
              item.id,
              item,
            ]
          )
        ).values()
      );

      const primaryBookingNumber =
  uniqueBookings[0]?.bookingNumber ||
  editableBooking.bookingNumber ||
  "";

    // Create a high-entropy, per-stay bearer token before sending the public
    // consent link. The token is written only by the authenticated admin UI.
    const consentToken = crypto.randomUUID() + crypto.randomUUID();
    const consentTokenBatch = writeBatch(db);
    uniqueBookings.forEach((item) => {
      consentTokenBatch.update(doc(db, "bookings", item.id), { consentToken });
    });
    await consentTokenBatch.commit();


    const bookingNumbers =
      uniqueBookings
        .map(
          (item) =>
            item.bookingNumber
        )
        .filter(Boolean);

    const villas =
      Array.from(
        new Set(
          uniqueBookings
            .map(
              (item) =>
                item.villa
            )
            .filter(Boolean)
        )
      );

    if (
      bookingNumbers.length ===
      0
    ) {
      bookingNumbers.push(
        primaryBookingNumber
      );
    }

    if (
      villas.length === 0
    ) {
      villas.push(
        editableBooking.villa
      );
    }



    const villaLines = villas
  .flatMap((villa) =>
    villa === "Both Villas"
      ? ["Green Wood Villa", "Mountain Villa"]
      : villa === "All Villas"
        ? [...GREEN_WOODS_VILLAS]
        : [villa === "Rain Paradise" ? "Green Wood Villa" : villa === "Rain Heaven" ? "Mountain Villa" : villa]
  )
  .filter(
    (villa, index, array) =>
      array.indexOf(villa) === index
  );

    const villaPreviewKey = villaLines
      .map((villa) =>
        villa === "Mountain Villa"
          ? "mountain-villa"
          : villa === "Infinity Villa"
            ? "infinity-villa"
            : "green-wood-villa"
      )
      .join("-and-") || "green-wood-villa";
    const consentLink =
      `${window.location.origin}/guest/consent/${primaryBookingNumber}/${villaPreviewKey}?token=${encodeURIComponent(consentToken)}&brand=green-woods-v3`;

const message =
  `Hello ${editableBooking.customerName},

Welcome to Green Woods 🌿

Please complete your Guest Consent Form before your arrival.

Booking No: ${bookingNumbers.join(" + ")}

Villas Booked:
${villaLines.map((villa) => `• ${villa}`).join("\n")}

Stay: ${new Date(editableBooking.checkIn).toLocaleDateString("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
})} → ${new Date(editableBooking.checkOut).toLocaleDateString("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
})}

Please click the link below to complete ONE consent form for your complete stay at Green Woods${
  villaLines.length > 1
    ? ", covering both villas booked under this reservation"
    : ""
}:

${consentLink}

Thank you,
The Green Woods Team`;

    window.location.href =
      `https://wa.me/91${mobile}?text=${encodeURIComponent(
        message
      )}`;
  }

  /* ==========================================
     Open New Booking
  ========================================== */

  function openNewBooking() {
    resetForm();

    setShowForm(true);
  }

  /* ==========================================
     Export CSV
  ========================================== */

  async function exportBookingsCSV() {
    const headers = [
      "Booking No",
      "Customer",
      "Phone",
      "Email",
      "Address",
      "Villa",
      "Booking Channel",
      "Check In",
      "Check Out",
      "Guests",
      "Total Amount",
      "Advance Paid",
      "Balance Amount",
      "Status",
      "Consent Status",
    ];

    const rows =
      bookings.map(
        (booking) => {
          const customer =
            customers.find(
              (c) =>
                c.id ===
                booking.customerId
            );

          return [
            booking.bookingNumber ||
              "",
            booking.customerName ||
              "",
            customer?.phone ||
              booking.phone ||
              "",
            customer?.email ||
              "",
            customer?.address ||
              "",
            booking.villa ||
              "",
            booking.bookingSource || "Phone Call",
            booking.checkIn ||
              "",
            booking.checkOut ||
              "",
            booking.guests,
            booking.totalAmount,
            booking.advancePaid,
            booking.balanceAmount,
            booking.status,
            booking.consentStatus ||
              "",
          ];
        }
      );

    const csv = [
      headers.join(","),
      ...rows.map((row) =>
        row
          .map(
            (value) =>
              `"${String(
                value ?? ""
              ).replace(
                /"/g,
                '""'
              )}"`
          )
          .join(",")
      ),
    ].join("\n");

    const filename =
      `Bookings_${new Date()
        .toISOString()
        .slice(0, 10)}.csv`;

    if (
      Capacitor.getPlatform() ===
      "web"
    ) {
      const blob =
        new Blob(
          [csv],
          {
            type:
              "text/csv;charset=utf-8;",
          }
        );

      const url =
        window.URL.createObjectURL(
          blob
        );

      const link =
        document.createElement(
          "a"
        );

      link.href = url;

      link.download =
        filename;

      document.body.appendChild(
        link
      );

      link.click();

      document.body.removeChild(
        link
      );

      window.URL.revokeObjectURL(
        url
      );
    } else {
      const result =
        await Filesystem.writeFile(
          {
            path: filename,

            data: btoa(
              unescape(
                encodeURIComponent(
                  csv
                )
              )
            ),

            directory:
              Directory.Documents,
          }
        );

      await Share.share({
        title:
          "Bookings Export",

        text:
          "Green Woods PMS Bookings CSV",

        url: result.uri,

        dialogTitle:
          "Save or Share CSV",
      });
    }
  }

  /* ==========================================
     Page UI
  ========================================== */

  return (
    <div className="space-y-6">

      {/* Header */}

      <BookingHeader
        onNewBooking={
          openNewBooking
        }
        onExport={
          exportBookingsCSV
        }
      />

      {/* Search */}

      <BookingSearch
        value={search}
        onChange={setSearch}
        filter={filter}
        onFilterChange={
          setFilter
        }
      />

      {/* Booking Form Modal */}

      <BookingModal
        show={showForm}
        editingId={editingId}
        allowBothVillas={
          !editingId || editingCombined
        }

        customerName={
          customerName
        }

        phone={phone}

        email={email}

        address={address}

        villa={villa}

        rainParadiseAmount={
          rainParadiseAmount
        }

        rainHeavenAmount={
          rainHeavenAmount
        }

        infinityVillaAmount={infinityVillaAmount}

        guests={guests}

        checkIn={checkIn}

        checkOut={checkOut}

        totalAmount={
          totalAmount
        }

        advancePaid={
          advancePaid
        }

        balanceAmount={
          balanceAmount
        }

        status={status}
        bookingSource={bookingSource}

        setCustomerName={handleCustomerNameChange}

        onPhoneChange={(
          value
        ) => {
          setPhone(value);

          searchCustomerByPhone(
            value
          );
        }}

        setEmail={setEmail}

        setAddress={
          setAddress
        }

        setVilla={handleVillaChange}

        setRainParadiseAmount={
          setRainParadiseAmount
        }

        setRainHeavenAmount={
          setRainHeavenAmount
        }

        setInfinityVillaAmount={setInfinityVillaAmount}

        setGuests={setGuests}

        setCheckIn={
          setCheckIn
        }

        setCheckOut={
          setCheckOut
        }

        setTotalAmount={
          setTotalAmount
        }

        setAdvancePaid={
          setAdvancePaid
        }

        setStatus={setStatus}
        setBookingSource={setBookingSource}

        onSave={saveBooking}

        onCancel={() => {
          resetForm();

          setShowForm(false);
        }}
      />

      {/* Booking Table */}

      <BookingTable
        bookings={
          filteredBookings
        }
        customers={
          customers
        }
        loading={loading}
        onEdit={editBooking}
        onDelete={
          deleteBooking
        }
        onSendConsent={
          sendConsent
        }
        onCompleteConsent={
          markConsentCompleted
        }
      />

      {/* Delete Dialog */}

      <DeletePinDialog
        open={
          showDeleteDialog
        }
        onClose={() => {
          setShowDeleteDialog(
            false
          );

          setBookingToDelete(
            null
          );
        }}
        onVerified={
          confirmDeleteBooking
        }
      />
    </div>
  );
}