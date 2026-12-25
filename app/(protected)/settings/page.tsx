"use client";

import { downloadBusinessBackup } from "@/app/lib/businessBackup";
import { BadgeCheck, Building2, Download, Info } from "lucide-react";

export default function SettingsPage() {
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
