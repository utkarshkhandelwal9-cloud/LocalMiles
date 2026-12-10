"use client";

import { useState } from "react";
import { updateBusiness, useBusiness } from "@/components/vendor/business/useBusiness";
import { Kpi, PageHeader, Panel } from "@/components/vendor/VendorShell";
import { Icon } from "@/components/ui/Icon";
import { formatDate } from "@/lib/format";

export default function Reviews() {
  const { account, data } = useBusiness();
  const reviews = [...(data.reviews ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const avg = reviews.length ? Math.round((reviews.reduce((a, r) => a + r.rating, 0) / reviews.length) * 10) / 10 : 0;
  const unanswered = reviews.filter((r) => !r.reply).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Reviews" description="Travellers who visited with a Digital Passport can review you. Replies show on your public page." />
      <div className="grid grid-cols-3 gap-3">
        <Kpi label="Average rating" value={reviews.length ? `${avg} ★` : "–"} />
        <Kpi label="Reviews" value={reviews.length} sub={`${reviews.filter((r) => r.code).length} from verified passport visits`} />
        <Kpi label="Waiting for a reply" value={unanswered} />
      </div>
      <Panel>
        {reviews.length === 0 ? (
          <p className="p-5 text-sm text-ink-muted">No reviews yet. They appear here after passport holders visit you.</p>
        ) : (
          <ul className="divide-y divide-ink/10">
            {reviews.map((r) => (
              <li key={r.id} className="space-y-2 p-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="font-semibold">{r.name}</span>
                  <span className="text-clay" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}<span className="text-ink/20">{"★".repeat(5 - r.rating)}</span></span>
                  {r.code && <span className="inline-flex items-center gap-1 rounded-full bg-forest/10 px-2 py-0.5 text-xs font-semibold text-forest"><Icon name="check" className="h-3 w-3" /> Verified visit</span>}
                  <span className="text-ink-muted">{formatDate(r.createdAt.slice(0, 10))}</span>
                </div>
                <p className="text-ink-soft">{r.text}</p>
                {r.reply ? (
                  <p className="rounded-xl bg-paper px-4 py-3 text-sm"><span className="font-semibold">Your reply:</span> {r.reply.text}</p>
                ) : (
                  <ReplyBox onSend={(text) => updateBusiness(account.id, (d) => {
                    const x = d.reviews?.find((y) => y.id === r.id);
                    if (x) x.reply = { text, at: new Date().toISOString() };
                  })} />
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function ReplyBox({ onSend }: { onSend: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <form className="flex gap-2" onSubmit={(e) => (e.preventDefault(), text.trim() && onSend(text.trim()))}>
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={400} placeholder="Write a public reply…" className="field flex-1" />
      <button type="submit" disabled={!text.trim()} className="rounded-full bg-forest px-4 text-sm font-semibold text-paper disabled:opacity-40">Reply</button>
    </form>
  );
}
