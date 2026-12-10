"use client";

import { useCallback, useState, type FormEvent } from "react";
import { useStays } from "@/components/vendor/stays/useStays";
import { BookingStatusBadge, setBookingStatus } from "@/components/vendor/stays/StatusBadge";
import { PageHeader } from "@/components/vendor/VendorShell";
import { QrScanner } from "@/components/scan/QrScanner";
import { Icon } from "@/components/ui/Icon";
import { update } from "@/lib/store";
import { isValidCodeFormat, normaliseCode } from "@/lib/passport";
import { formatDate, plural, todayISO } from "@/lib/format";

/** Front desk: scan a guest's Digital Passport QR (or type the code) to find their booking and check them in or out. */
export default function StaysCheckIn() {
  const { data, bookings } = useStays();
  const [input, setInput] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const today = todayISO();

  const lookup = useCallback((raw: string) => {
    setScanning(false);
    const c = normaliseCode(raw);
    setInput(c.length === 8 ? `${c.slice(0, 4)} ${c.slice(4)}` : raw);
    setCode(c);
  }, []);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    lookup(input);
  };

  const booking = code ? bookings.find((b) => b.code === code) : undefined;
  const room = booking && data.rooms.find((r) => r.id === booking.roomId);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Guest check-in" description="Scan the guest’s Digital Passport QR code to pull up their booking at the front desk." />

      {scanning ? (
        <QrScanner onCode={lookup} onClose={() => setScanning(false)} />
      ) : (
        <button type="button" onClick={() => (setScanning(true), setCode(null))} className="flex w-full items-center justify-center gap-3 rounded-2xl bg-forest px-6 py-5 text-lg font-semibold text-paper">
          <Icon name="scan" className="h-7 w-7" /> Scan passport QR code
        </button>
      )}

      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
        <label className="flex-1">
          <span className="sr-only">Passport code</span>
          <input
            value={input}
            onChange={(e) => (setInput(e.target.value.toUpperCase()), setCode(null))}
            placeholder="or type the code"
            maxLength={12}
            autoComplete="off"
            spellCheck={false}
            className="h-14 w-full rounded-2xl border border-ink/20 bg-white px-5 font-mono text-2xl tracking-[0.15em] outline-none focus:border-forest"
          />
        </label>
        <button type="submit" disabled={!input.trim()} className="h-14 rounded-2xl border border-forest px-6 font-semibold text-forest disabled:opacity-40">Find booking</button>
      </form>

      {code && !booking && (
        <div className="flex gap-4 rounded-2xl border border-clay/40 bg-clay-soft p-5" role="alert">
          <Icon name="alert" className="h-6 w-6 shrink-0 text-clay" />
          <div>
            <p className="font-semibold">{isValidCodeFormat(code) ? "No booking at your property with this passport" : "That isn’t a passport code"}</p>
            <p className="mt-1 text-sm text-ink-soft">Check the code with the guest. Passports from bookings at other hotels don’t show here.</p>
          </div>
        </div>
      )}

      {booking && (
        <div className="overflow-hidden rounded-2xl border border-forest/30 bg-white" role="status">
          <div className="flex items-center justify-between gap-3 bg-forest px-5 py-4 text-paper">
            <div>
              <p className="font-semibold">{booking.guest.fullName}</p>
              <p className="font-mono text-sm text-paper/80">{booking.code.slice(0, 4)} {booking.code.slice(4)}</p>
            </div>
            <BookingStatusBadge status={booking.status} />
          </div>
          <dl className="grid grid-cols-2 gap-4 px-5 py-4 text-sm sm:grid-cols-3">
            <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Room</dt><dd>{room?.name ?? booking.roomId}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Stay</dt><dd>{formatDate(booking.checkIn, { day: "numeric", month: "short" })} – {formatDate(booking.checkOut, { day: "numeric", month: "short" })}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Guests</dt><dd>{plural(booking.guests, "guest")} · {plural(booking.nights, "night")}</dd></div>
            <div className="col-span-2 sm:col-span-3"><dt className="text-xs uppercase tracking-wider text-ink-muted">Requests</dt><dd>{booking.guest.requests || "None"}</dd></div>
          </dl>
          <div className="flex flex-wrap gap-2 border-t border-ink/10 px-5 py-4">
            {booking.status === "confirmed" && booking.checkIn <= today && booking.checkOut >= today && (
              <button type="button" onClick={() => setBookingStatus(update, booking.code, "checked-in")} className="rounded-full bg-forest px-5 py-2.5 font-semibold text-paper">Check in</button>
            )}
            {booking.status === "checked-in" && (
              <button type="button" onClick={() => setBookingStatus(update, booking.code, "checked-out")} className="rounded-full bg-forest px-5 py-2.5 font-semibold text-paper">Check out</button>
            )}
            {booking.status === "confirmed" && booking.checkIn > today && <p className="text-sm text-ink-muted">Arrives on {formatDate(booking.checkIn)}. Check-in opens that day.</p>}
            {booking.status === "cancelled" && <p className="text-sm text-ink-muted">This booking was cancelled.</p>}
            <button type="button" onClick={() => (setInput(""), setCode(null))} className="ml-auto text-sm font-semibold text-forest">Next guest</button>
          </div>
        </div>
      )}
    </div>
  );
}
