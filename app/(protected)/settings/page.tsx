"use client";

import { useState } from "react";
import { auth } from "@/app/lib/firebase";
import { downloadBusinessBackup } from "@/app/lib/businessBackup";
import { BadgeCheck, Building2, Download, Info, UserPlus } from "lucide-react";

export default function SettingsPage() {
  const [userId, setUserId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [accountMessage, setAccountMessage] = useState("");
  const [accountError, setAccountError] = useState("");
  const isOwner = auth.currentUser?.email?.toLowerCase() === "vicharetejas9@gmail.com";

  async function createClientAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setAccountMessage("");
    setAccountError("");
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error("Please sign in again.");
      const response = await fetch("/api/pms-users", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ userId, displayName, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Account creation failed.");
      setAccountMessage("Client account created. User ID: " + result.userId);
      setUserId("");
      setDisplayName("");
      setPassword("");
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : "Account creation failed.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-8">
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
          <Building2 className="h-7 w-7" />
        </div>
        <div>
          <p className="flex items-center gap-1.5 text-base font-semibold text-slate-900">Green Woods PMS <BadgeCheck className="h-4 w-4 text-blue-600" /></p>
          <p className="text-sm text-slate-500">Property Management</p>
        </div>
      </div>

      {isOwner && (
        <section className="rounded-xl border border-emerald-200 bg-white p-4 sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <UserPlus className="h-6 w-6 text-emerald-700" />
            <div>
              <h2 className="font-semibold text-slate-900">Create client login</h2>
              <p className="text-sm text-slate-500">Give the client their own user ID and password for the Green Woods PMS app.</p>
            </div>
          </div>
          <form onSubmit={createClientAccount} className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">Client name
              <input required maxLength={80} value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" placeholder="Client name" />
            </label>
            <label className="text-sm font-medium text-slate-700">Choose user ID
              <input required minLength={3} maxLength={24} pattern="[a-zA-Z0-9._-]+" value={userId} onChange={(e) => setUserId(e.target.value.toLowerCase())} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" placeholder="e.g. greenwoodsowner" />
            </label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">Temporary password (minimum 10 characters)
              <input required minLength={10} maxLength={128} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" placeholder="Set a temporary password" />
            </label>
            {accountError && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{accountError}</p>}
            {accountMessage && <p role="status" className="text-sm text-emerald-700 sm:col-span-2">{accountMessage}. Share credentials securely and ask the client to change the password after first login.</p>}
            <button disabled={creating} className="flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 sm:col-span-2">
              <UserPlus className="h-4 w-4" /> {creating ? "Creating account..." : "Create client account"}
            </button>
          </form>
        </section>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center gap-3 border-b border-slate-100 p-4">
          <Info className="h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <h2 className="font-semibold text-slate-900">Business details pending</h2>
            <p className="mt-1 text-sm text-slate-500">Green Woods contact information, address and payment details will be added when the client provides them.</p>
          </div>
        </div>
        <div className="p-4">
          <p className="text-sm font-medium text-slate-700">Properties</p>
          <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-slate-600">
            <li>Green Wood Villa</li>
            <li>Mountain Villa</li>
            <li>Infinity Villa</li>
          </ul>
        </div>
      </div>

      <button onClick={downloadBusinessBackup} className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800">
        <Download className="h-4 w-4" /> Download Business Backup (.xlsx)
      </button>

      <div className="rounded-xl bg-slate-50 p-4 sm:p-6">
        <h3 className="text-base font-semibold text-slate-900">Green Woods PMS</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">Property management for Green Wood Villa, Mountain Villa and Infinity Villa, including reservations, guest management, payments, reports and daily operations.</p>
      </div>
    </div>
  );
}
