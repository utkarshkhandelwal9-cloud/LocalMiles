"use client";

import { useState, type FormEvent } from "react";
import { updateStays, useStays } from "@/components/vendor/stays/useStays";
import { PageHeader, Panel } from "@/components/vendor/VendorShell";
import { Icon } from "@/components/ui/Icon";
import { formatDate } from "@/lib/format";
import { stayDocs, type StayDocKey, type StayVerification } from "@/lib/types";

const statusCopy: Record<StayVerification["status"], { label: string; body: string; tone: string }> = {
  "not-submitted": { label: "Not submitted", body: "Add your registration documents. Travellers see a Verified badge once our team has checked them.", tone: "bg-ink/5 text-ink-muted" },
  pending: { label: "Under review", body: "Our team is checking your documents, usually within 2 working days.", tone: "bg-clay-soft text-clay" },
  verified: { label: "Verified", body: "Your property shows a Verified badge on its listing.", tone: "bg-forest/10 text-forest" },
  rejected: { label: "Changes needed", body: "Please fix the points below and submit again.", tone: "bg-clay-soft text-clay" },
};

export default function Verification() {
  const { account, data } = useStays();
  const v: StayVerification = data.property.verification ?? { status: "not-submitted", documents: {} };
  const [docs, setDocs] = useState(v.documents);
  const [msg, setMsg] = useState<string | null>(null);
  const locked = v.status === "pending" || v.status === "verified";
  const s = statusCopy[v.status];

  const setDoc = (k: StayDocKey, patch: Partial<{ number: string; fileName: string }>) => {
    setDocs((d) => ({ ...d, [k]: { number: "", ...d[k], ...patch } }));
    setMsg(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const missing = stayDocs.filter((d) => d.required && !(docs[d.key]?.number.trim() && docs[d.key]?.fileName));
    if (missing.length) return setMsg(`Add the number and a file for: ${missing.map((d) => d.label).join(", ")}.`);
    updateStays(account.id, (d) => {
      d.property.verification = { status: "pending", documents: docs, submittedAt: new Date().toISOString() };
    });
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <PageHeader title="Legal verification" description="Registrations every hotel and homestay on the platform must hold. They’re checked before your listing gets a Verified badge." />

      <div className="flex items-start gap-4 rounded-2xl border border-ink/10 bg-white p-5">
        <Icon name="shield" className="h-7 w-7 shrink-0 text-forest" />
        <div className="flex-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold">Status <span className={`rounded-full px-2.5 py-0.5 text-xs ${s.tone}`}>{s.label}</span></p>
          <p className="mt-1 text-sm text-ink-soft">{s.body}</p>
          {v.note && v.status === "rejected" && <p className="mt-2 rounded-xl bg-clay-soft px-3 py-2 text-sm">{v.note}</p>}
          {v.submittedAt && <p className="mt-1 text-xs text-ink-muted">Submitted {formatDate(v.submittedAt.slice(0, 10))}{v.reviewedAt ? ` · reviewed ${formatDate(v.reviewedAt.slice(0, 10))}` : ""}</p>}
        </div>
        {v.status === "verified" && (
          <button type="button" onClick={() => window.confirm("Update your documents? Your Verified badge is removed until our team checks them again.") && updateStays(account.id, (d) => void (d.property.verification = { ...v, status: "not-submitted" }))} className="shrink-0 text-sm font-semibold text-forest">
            Update documents
          </button>
        )}
      </div>

      <Panel title="Documents">
        <ul className="divide-y divide-ink/10">
          {stayDocs.map((d) => {
            const doc = docs[d.key];
            return (
              <li key={d.key} className="grid gap-3 p-5 md:grid-cols-[1.2fr_1fr_1fr] md:items-center">
                <div>
                  <p className="font-medium">{d.label} {d.required ? <span className="text-clay">*</span> : <span className="text-xs text-ink-muted">(if applicable)</span>}</p>
                  <p className="text-xs text-ink-muted">{d.hint}</p>
                </div>
                <input className="field" disabled={locked} value={doc?.number ?? ""} onChange={(e) => setDoc(d.key, { number: e.target.value })} placeholder="Registration / licence number" aria-label={`${d.label} number`} />
                <label className={`flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-dashed px-3 text-sm ${doc?.fileName ? "border-forest/40 text-forest" : "border-ink/25 text-ink-muted"} ${locked ? "pointer-events-none opacity-60" : ""}`}>
                  <Icon name={doc?.fileName ? "check" : "plus"} className="h-4 w-4 shrink-0" />
                  <span className="truncate">{doc?.fileName ?? "Upload PDF or photo"}</span>
                  <input type="file" accept=".pdf,image/*" className="sr-only" disabled={locked} onChange={(e) => e.target.files?.[0] && setDoc(d.key, { fileName: e.target.files[0].name })} />
                </label>
              </li>
            );
          })}
        </ul>
      </Panel>

      {!locked && (
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" className="rounded-full bg-forest px-6 py-3 font-semibold text-paper">Submit for verification</button>
          {msg && <p className="text-sm text-clay" role="alert">{msg}</p>}
        </div>
      )}
      <p className="text-xs text-ink-muted">In this prototype, files stay in your browser and only their names are saved. Documents are used only to verify your listing.</p>
    </form>
  );
}
