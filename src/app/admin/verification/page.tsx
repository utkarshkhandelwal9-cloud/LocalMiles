"use client";

import { useState } from "react";
import { useAdmin } from "@/components/admin/useAdmin";
import { PageHeader, Panel } from "@/components/vendor/VendorShell";
import { ChipButton } from "@/components/ui/ChipButton";
import { adminUpdate } from "@/lib/geo";
import { formatDate } from "@/lib/format";
import { stayDocs, type StayVerification } from "@/lib/types";

const label: Record<StayVerification["status"], { text: string; cls: string }> = {
  "not-submitted": { text: "Not submitted", cls: "bg-ink/10 text-ink-muted" },
  pending: { text: "Pending", cls: "bg-[#F6E7C8] text-[#8A5A00]" },
  verified: { text: "Verified", cls: "bg-forest/10 text-forest" },
  rejected: { text: "Changes needed", cls: "bg-clay-soft text-clay" },
};

/** Platform admin checks each hotel's legal documents before it gets the Verified badge. */
export default function HotelVerification() {
  const { state } = useAdmin();
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const all = Object.entries(state.stays).map(([id, d]) => ({ id, d, v: d.property.verification ?? ({ status: "not-submitted", documents: {} } as StayVerification) }));
  const list = all.filter((x) => filter === "all" || x.v.status === "pending");

  const decide = (id: string, ok: boolean) =>
    adminUpdate((s) => {
      const v = s.stays[id].property.verification;
      if (!v) return;
      v.status = ok ? "verified" : "rejected";
      v.reviewedAt = new Date().toISOString();
      v.note = ok ? undefined : notes[id]?.trim() || "One or more documents couldn’t be verified. Please upload clear copies.";
    });

  return (
    <div className="space-y-6">
      <PageHeader title="Hotel verification" description="Check each property’s registrations. Only verified properties show the Verified badge to travellers." />
      <div className="flex gap-2">
        <ChipButton active={filter === "pending"} onClick={() => setFilter("pending")}>Pending <span className="opacity-60">{all.filter((x) => x.v.status === "pending").length}</span></ChipButton>
        <ChipButton active={filter === "all"} onClick={() => setFilter("all")}>All properties</ChipButton>
      </div>
      {list.length === 0 && <p className="rounded-2xl border border-dashed border-ink/20 bg-white p-8 text-center text-sm text-ink-muted">Nothing waiting for review.</p>}
      {list.map(({ id, d, v }) => (
        <Panel key={id} title={d.property.name} action={<span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${label[v.status].cls}`}>{label[v.status].text}</span>}>
          <div className="p-5">
            <p className="text-sm text-ink-muted">{d.property.type} · {d.property.area} · {d.property.address}{v.submittedAt ? ` · submitted ${formatDate(v.submittedAt.slice(0, 10))}` : ""}</p>
            <table className="mt-4 w-full text-sm">
              <tbody className="divide-y divide-ink/10">
                {stayDocs.map((doc) => (
                  <tr key={doc.key}>
                    <th scope="row" className="py-2 pr-4 text-left font-medium">{doc.label}</th>
                    <td className="py-2 pr-4 font-mono text-xs">{v.documents[doc.key]?.number || <span className="font-sans text-ink-muted">{doc.required ? "Missing" : "Not provided"}</span>}</td>
                    <td className="py-2 text-ink-muted">{v.documents[doc.key]?.fileName ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {v.status === "pending" && (
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input className="field flex-1" placeholder="Note if changes are needed (sent to the hotel)" value={notes[id] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [id]: e.target.value }))} />
                <button type="button" onClick={() => decide(id, false)} className="rounded-full border border-clay/40 px-4 py-2 text-sm font-semibold text-clay">Ask for changes</button>
                <button type="button" onClick={() => decide(id, true)} className="rounded-full bg-forest px-4 py-2 text-sm font-semibold text-paper">Mark verified</button>
              </div>
            )}
          </div>
        </Panel>
      ))}
    </div>
  );
}
