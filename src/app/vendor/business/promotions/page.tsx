"use client";

import { useState, type FormEvent } from "react";
import { useBusiness } from "@/components/vendor/business/useBusiness";
import { Kpi, PageHeader, Panel } from "@/components/vendor/VendorShell";
import { Field, TextInput } from "@/components/auth/Field";
import { promoAudience } from "@/lib/insights";
import { newId, update } from "@/lib/store";
import { offerAvailability } from "@/lib/verify";
import { formatDate } from "@/lib/format";
import { alertBlock } from "@/lib/geo";

/** Most promos a business may send in 7 days, so travellers don't get spammed. */
const PROMOS_PER_WEEK = 2;

export default function Promotions() {
  const { account, state, data } = useBusiness();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [offerId, setOfferId] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const audience = promoAudience(state, data);
  const promos = [...(data.promos ?? [])].sort((a, b) => b.sentAt.localeCompare(a.sentAt));
  const weekAgo = Date.now() - 7 * 86400_000;
  const sentThisWeek = promos.filter((p) => new Date(p.sentAt).getTime() > weekAgo).length;
  const left = Math.max(0, PROMOS_PER_WEEK - sentThisWeek);
  const liveOffers = data.offers.filter((o) => offerAvailability(data, o).ok);
  const totalReach = promos.reduce((a, p) => a + p.reach, 0);
  const totalOpens = promos.reduce((a, p) => a + p.opens, 0);

  const send = (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 4 || message.trim().length < 10) return setMsg({ ok: false, text: "Add a short title and a message." });
    if (!left) return setMsg({ ok: false, text: `You can send ${PROMOS_PER_WEEK} promotions a week. Try again in a few days.` });
    if (data.profile.status !== "live") return setMsg({ ok: false, text: "Promotions unlock once your business is live." });
    const now = new Date().toISOString();
    let delivered = 0;
    update((s) => {
      const b = s.businesses[account.id];
      // Same rules as nearby alerts: quiet hours and the daily cap set by the platform admin.
      const recipients = audience.filter((cid) => alertBlock(s, cid) === null);
      delivered = recipients.length;
      (b.promos ??= []).push({ id: newId("promo"), title: title.trim(), message: message.trim(), offerId: offerId || undefined, sentAt: now, reach: delivered, opens: 0 });
      for (const cid of recipients) {
        (s.alerts[cid] ??= []).unshift({
          id: newId("al"),
          at: now,
          key: `promo:${account.id}`,
          title: `${b.profile.name}: ${title.trim()}`,
          body: message.trim(),
          href: b.profile.partnerSlug ? `/offers/${b.profile.partnerSlug}` : "/offers",
        });
      }
    });
    setTitle("");
    setMessage("");
    setOfferId("");
    setMsg({ ok: true, text: delivered === audience.length ? `Sent to ${delivered} passport ${delivered === 1 ? "holder" : "holders"} in town.` : `Sent to ${delivered} of ${audience.length}. The rest are in quiet hours or have reached today’s alert limit.` });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Promotions" description="Send a short message to passport holders staying in your town right now: events, new dishes, a quiet-hours deal." />
      <div className="grid grid-cols-3 gap-3">
        <Kpi label="Can receive now" value={audience.length} sub="Opted in and staying in town" />
        <Kpi label="Sent so far" value={promos.length} sub={`${totalReach} deliveries`} />
        <Kpi label="Opened" value={totalReach ? `${Math.round((totalOpens / totalReach) * 100)}%` : "–"} sub={`${left} of ${PROMOS_PER_WEEK} left this week`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Panel title="New promotion">
          <form onSubmit={send} className="space-y-4 p-5" noValidate>
            <Field label="Title" hint="Up to 60 characters.">
              <TextInput value={title} maxLength={60} onChange={(e) => (setTitle(e.target.value), setMsg(null))} placeholder="Live acoustic night this Saturday" />
            </Field>
            <Field label="Message" hint="Up to 200 characters. Keep it friendly and specific.">
              <textarea rows={3} maxLength={200} className="field h-auto py-3" value={message} onChange={(e) => (setMessage(e.target.value), setMsg(null))} placeholder="Acoustic set on the terrace from 7 PM. Passport holders get a free lemon tea." />
            </Field>
            <Field label="Link an offer (optional)">
              <select className="field" value={offerId} onChange={(e) => setOfferId(e.target.value)}>
                <option value="">No offer</option>
                {liveOffers.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
              </select>
            </Field>
            {msg && <p className={`text-sm ${msg.ok ? "text-forest" : "text-clay"}`} role="status">{msg.text}</p>}
            <button type="submit" className="rounded-full bg-forest px-6 py-2.5 font-semibold text-paper">Send to {audience.length} {audience.length === 1 ? "traveller" : "travellers"}</button>
            <p className="text-xs text-ink-muted">Only travellers who switched on nearby alerts receive promotions, within the platform’s quiet hours and daily limits. You never see their phone or email.</p>
          </form>
        </Panel>
        <Panel title="Sent">
          {promos.length === 0 ? (
            <p className="p-5 text-sm text-ink-muted">Nothing sent yet.</p>
          ) : (
            <ul className="divide-y divide-ink/10">
              {promos.map((p) => (
                <li key={p.id} className="px-5 py-3 text-sm">
                  <p className="font-semibold">{p.title}</p>
                  <p className="text-ink-soft">{p.message}</p>
                  <p className="mt-1 text-xs text-ink-muted">{formatDate(p.sentAt.slice(0, 10))} · {p.reach} delivered · {p.opens} opened</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
