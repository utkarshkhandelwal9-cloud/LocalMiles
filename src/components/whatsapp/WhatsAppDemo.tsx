"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Miles } from "@/components/layout/Miles";
import { Icon } from "@/components/ui/Icon";
import { addDays, formatDate, toISODate } from "@/lib/format";
import { generatePassportCode } from "@/lib/passport";
import { getDestination, getHotelsByDestination } from "@/lib/queries";
import { site } from "@/lib/site";
import { update, useAppState } from "@/lib/store";
import { verifyPassport } from "@/lib/verify";
import { handleMessage, type BotInput, type BotReply } from "@/lib/whatsapp/bot";
import { localBotStore } from "@/lib/whatsapp/localStore";

type Message = { from: "vendor"; body: string; at: string } | { from: "bot"; reply: BotReply; at: string };
const clock = () => new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export function WhatsAppDemo() {
  const state = useAppState();
  const [vendorId, setVendorId] = useState("");
  if (!state) return <div className="mt-8 h-[640px] animate-pulse rounded-3xl bg-ink/5" aria-busy="true" />;

  const vendors = state.accounts.filter((a) => a.role === "vendor" && a.track === "business" && state.businesses[a.id]);
  const vendor = vendors.find((v) => v.id === vendorId) ?? vendors[0];
  if (!vendor) return <p className="mt-8">There are no partner businesses yet.</p>;
  const business = state.businesses[vendor.id];
  const passports = state.bookings.map((b) => ({ b, status: verifyPassport(state, business, b.code).status }));
  const valid = passports.filter((p) => p.status === "valid").slice(0, 4);
  const other = passports.filter((p) => p.status === "ended" || p.status === "cancelled" || p.status === "not-started");
  const samples = [...valid, ...["ended", "cancelled"].flatMap((st) => other.filter((p) => p.status === st).slice(0, 1))];
  const recent = [...business.redemptions].sort((a, b) => b.redeemedAt.localeCompare(a.redeemedAt)).slice(0, 4);
  const town = business.profile.destinationSlug;

  // Saved sample stays expire after a few days, so a demo can always add a fresh guest.
  const addGuest = () => {
    const hotel = getHotelsByDestination(town)[0];
    if (!hotel) return;
    const room = hotel.rooms[0];
    update((s) => {
      const names = ["Aarav Gupta", "Meera Nair", "Kabir Singh", "Ishita Rao"];
      s.bookings.push({
        code: generatePassportCode(), hotelSlug: hotel.slug, roomId: room.id, status: "checked-in",
        checkIn: toISODate(new Date()), checkOut: toISODate(addDays(new Date(), 2)), guests: 2, nights: 2,
        roomTotal: room.price * 2, taxes: 0, total: room.price * 2,
        guest: { fullName: names[s.bookings.length % names.length], email: "guest@example.com", phone: "0000000000" },
        createdAt: new Date().toISOString(),
      });
    });
  };

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,420px)_1fr]">
      <Chat key={vendor.id} phone={vendor.phone} samples={samples.map((p) => ({ code: p.b.code, label: p.status === "valid" ? p.b.guest.fullName.split(" ")[0] : p.status }))} />

      <div className="min-w-0 space-y-6">
        <section className="card p-5">
          <label className="block">
            <span className="field-label">You are replying as</span>
            <select className="field" value={vendor.id} onChange={(e) => setVendorId(e.target.value)}>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>{state.businesses[v.id].profile.name}</option>
              ))}
            </select>
          </label>
          <p className="mt-3 text-sm text-ink-muted">The bot recognises the shop by its WhatsApp number, so there’s nothing to log in to.</p>
        </section>

        <section className="card p-5">
          <h2 className="font-display text-2xl">Guests with a passport today</h2>
          {valid.length === 0 && <p className="mt-2 text-sm text-ink-muted">Nobody is staying in {getDestination(town)?.name ?? town} today.</p>}
          <ul className="mt-3 divide-y divide-ink/10">
            {valid.map(({ b }) => (
              <li key={b.code} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm">
                <span>
                  <span className="font-medium">{b.guest.fullName}</span>
                  <span className="text-ink-muted"> · until {formatDate(b.checkOut, { day: "numeric", month: "short" })}</span>
                </span>
                <Link href={`/passport/${b.code}`} target="_blank" className="font-mono font-semibold text-forest underline underline-offset-4">{b.code.slice(0, 4)} {b.code.slice(4)}</Link>
              </li>
            ))}
          </ul>
          <button type="button" onClick={addGuest} className="mt-3 rounded-full border border-ink/20 px-4 py-2 text-sm font-semibold hover:border-ink/40">Add a sample guest</button>
        </section>

        <section className="card p-5" aria-live="polite">
          <h2 className="font-display text-2xl">On the website</h2>
          <p className="mt-1 text-sm text-ink-muted">The partner dashboard and the guest’s passport update at the same time.</p>
          {recent.length === 0 ? (
            <p className="mt-3 text-sm">No redemptions yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-ink/10">
              {recent.map((r) => (
                <li key={r.id} className="flex items-start justify-between gap-4 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="block font-medium">{r.offerTitle}</span>
                    <span className="text-ink-muted">{r.guestName} · {new Date(r.redeemedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.via === "whatsapp" ? "bg-forest text-paper" : "bg-ink/5 text-ink-muted"}`}>{r.via === "whatsapp" ? "WhatsApp" : "Website"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Chat({ phone, samples }: { phone: string; samples: { code: string; label: string }[] }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [openList, setOpenList] = useState<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, openList]);

  const send = async (body: string, input: BotInput) => {
    if (busy) return;
    setBusy(true);
    setOpenList(null);
    setMessages((m) => [...m, { from: "vendor", body, at: clock() }]);
    await new Promise((r) => setTimeout(r, 500)); // feels like a reply, not a page update
    const replies = await handleMessage(phone, input, localBotStore);
    setMessages((m) => [...m, ...replies.map((reply) => ({ from: "bot" as const, reply, at: clock() }))]);
    setBusy(false);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    void send(text, { text });
  };

  return (
    <section aria-label="WhatsApp preview" className="flex h-[680px] flex-col overflow-hidden rounded-[2rem] border-[10px] border-ink bg-[#ECE5DB]">
      <header className="flex items-center gap-3 bg-forest px-4 py-3 text-paper">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFC42E]">
          <Miles small eye="#FFC42E" className="h-6 w-auto" />
        </span>
        <div>
          <p className="font-semibold leading-tight">{site.name} Partners</p>
          <p className="text-xs text-paper/70">{busy ? "typing…" : "Business account"}</p>
        </div>
      </header>

      <div ref={scroller} className="flex-1 space-y-2 overflow-y-auto p-3" role="log" aria-label="Messages">
        {messages.length === 0 && <p className="mx-auto mt-4 max-w-[16rem] rounded-xl bg-white/70 p-3 text-center text-sm text-ink-soft">Tap a guest’s code below, or type one, to start.</p>}
        {messages.map((m, i) =>
          m.from === "vendor" ? (
            <div key={i} className="ml-auto w-fit max-w-[80%] rounded-xl rounded-tr-sm bg-[#DDF3D0] px-3 py-2 text-[15px]">
              {m.body} <Time>{m.at}</Time>
            </div>
          ) : (
            <div key={i} className="max-w-[88%] space-y-1">
              <div className="rounded-xl rounded-tl-sm bg-white px-3 py-2 text-[15px]">
                <p className="whitespace-pre-line [overflow-wrap:anywhere]"><Bold text={m.reply.body} /></p>
                <Time>{m.at}</Time>
              </div>
              {m.reply.type === "buttons" && m.reply.buttons.map((b) => <Tap key={b.id} disabled={busy} onClick={() => send(b.title, { tap: b.id })}>{b.title}</Tap>)}
              {m.reply.type === "list" && (
                <>
                  <Tap disabled={busy} expanded={openList === i} onClick={() => setOpenList(openList === i ? null : i)}>{m.reply.button}</Tap>
                  {openList === i && (
                    <ul className="divide-y divide-ink/10 overflow-hidden rounded-xl bg-white">
                      {m.reply.rows.map((r) => (
                        <li key={r.id}>
                          <button type="button" disabled={busy} onClick={() => send(r.title, { tap: r.id })} className="w-full px-3 py-2.5 text-left hover:bg-paper">
                            <span className="block text-[15px] font-medium">{r.title}</span>
                            {r.description && <span className="block text-xs text-ink-muted">{r.description}</span>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          ),
        )}
        {busy && <p className="w-fit rounded-xl bg-white px-4 py-2 text-ink-muted" aria-hidden="true">…</p>}
      </div>

      <div className="border-t border-ink/10 bg-paper p-2">
        {samples.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
            {samples.map((s) => (
              <button key={s.code} type="button" disabled={busy} onClick={() => send(s.code, { text: s.code })} className="shrink-0 rounded-full border border-ink/15 bg-white px-3 py-1.5 text-xs">
                <span className="font-mono font-semibold">{s.code}</span> <span className="text-ink-muted">{s.label}</span>
              </button>
            ))}
          </div>
        )}
        <form onSubmit={submit} className="flex gap-2">
          <label className="flex-1">
            <span className="sr-only">Message</span>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Passport code" autoComplete="off" maxLength={200} className="h-11 w-full rounded-full bg-white px-4 outline-none ring-forest/40 focus:ring-2" />
          </label>
          <button type="submit" disabled={busy || !draft.trim()} aria-label="Send" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest text-paper disabled:opacity-40">
            <Icon name="arrowRight" className="h-5 w-5" />
          </button>
        </form>
      </div>
    </section>
  );
}

function Tap({ children, onClick, disabled, expanded }: { children: ReactNode; onClick: () => void; disabled?: boolean; expanded?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-expanded={expanded} className="block w-full rounded-xl bg-white px-3 py-2.5 text-center text-[15px] font-semibold text-forest hover:bg-paper">
      {children}
    </button>
  );
}

const Time = ({ children }: { children: ReactNode }) => <span className="ml-2 inline-block text-[11px] text-ink-muted">{children}</span>;

/** WhatsApp shows *this* as bold. */
function Bold({ text }: { text: string }) {
  return <>{text.split(/(\*[^*\n]+\*)/).map((part, i) => (/^\*[^*\n]+\*$/.test(part) ? <strong key={i}>{part.slice(1, -1)}</strong> : part))}</>;
}
