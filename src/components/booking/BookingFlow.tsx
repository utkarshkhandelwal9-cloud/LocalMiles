"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { GuestDetails, Hotel } from "@/lib/types";
import type { LiveRoom, stayQuote } from "@/lib/stays";
import { useSession } from "@/lib/auth";
import { formatDate, formatPrice, plural } from "@/lib/format";
import { generatePassportCode } from "@/lib/passport";
import { saveBooking } from "@/lib/bookings";
import { bookInDatabase } from "@/lib/supabase/trips";
import { realAuth } from "@/lib/auth";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Steps } from "./Steps";

type Errors = Partial<Record<keyof GuestDetails, string>>;

function validate(g: GuestDetails): Errors {
  const e: Errors = {};
  if (g.fullName.trim().length < 2) e.fullName = "Please enter the lead guest’s full name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g.email.trim())) e.email = "Please enter a valid email address.";
  if (g.phone.replace(/\D/g, "").length < 10) e.phone = "Please enter a 10-digit mobile number.";
  return e;
}

export function BookingFlow({
  hotel,
  room,
  checkIn,
  checkOut,
  guests,
  nights,
  editHref,
  q,
}: {
  hotel: Hotel;
  room: LiveRoom;
  q: NonNullable<ReturnType<typeof stayQuote>>;
  checkIn: string;
  checkOut: string;
  guests: number;
  nights: number;
  editHref: string;
}) {
  const { hydrated, account } = useSession();
  const customer = account?.role === "customer" ? account : null;
  const router = useRouter();
  const [step, setStep] = useState<0 | 1>(0);
  const [guest, setGuest] = useState<GuestDetails>({ fullName: "", email: "", phone: "", requests: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [agree, setAgree] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState("");
  // Prefill the lead guest from the signed-in traveller, once.
  useEffect(() => {
    if (customer) setGuest((g) => (g.fullName || g.email ? g : { ...g, fullName: customer.name, email: customer.email, phone: customer.phone }));
  }, [customer?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const soldOut = q.soldOutDates.length > 0;

  const toReview = (e: FormEvent) => {
    e.preventDefault();
    const found = validate(guest);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(`guest-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setStep(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const confirm = async () => {
    if (soldOut) return;
    setSubmitting(true);
    setSaveError("");
    const details = { hotelSlug: hotel.slug, roomId: room.id, checkIn, checkOut, guests, guest: { ...guest, fullName: guest.fullName.trim(), email: guest.email.trim() } };
    // Live listings are booked in the database, which checks availability and prices and issues the passport code.
    const saved = await bookInDatabase(details);
    if (saved.ok === false) {
      setSubmitting(false);
      return setSaveError(saved.error);
    }
    if (saved.ok === true) {
      saveBooking(saved.booking);
      // Confirmation email / WhatsApp, sent by the server once its keys are set up.
      void fetch("/api/notify/booking", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: saved.booking.code }), keepalive: true }).catch(() => undefined);
      return router.push(`/booking/confirmed?code=${saved.booking.code}`);
    }
    // Preview-only listing: keep the demo booking on this device.
    const code = generatePassportCode();
    saveBooking({ ...details, code, nights, roomTotal: q.roomTotal, taxes: q.taxes, total: q.total, createdAt: new Date().toISOString() });
    router.push(`/booking/confirmed?code=${code}`);
  };

  const set = (k: keyof GuestDetails) => (e: { target: { value: string } }) => {
    setGuest((g) => ({ ...g, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };

  return (
    <div>
      <Steps current={step} />

      {step === 0 ? (
        <form onSubmit={toReview} noValidate className="mt-8 space-y-5">
          <h1 className="font-display text-3xl md:text-4xl">Who’s checking in?</h1>
          <p className="text-ink-muted">We’ll send the booking confirmation and Digital Passport to these details.</p>
          {hydrated && !customer && (
            <p className="rounded-xl bg-white p-4 text-sm text-ink-soft ring-1 ring-ink/10">
              <Link href={`/login/customer?next=${encodeURIComponent(typeof window === "undefined" ? "" : window.location.pathname + window.location.search)}`} className="font-semibold text-forest hover:underline">Log in</Link>{" "}
              to keep this booking and its Digital Passport in your account, or continue as a guest.
            </p>
          )}

          <Field id="fullName" label="Full name (as on ID)" error={errors.fullName}>
            <input id="guest-fullName" className="field" autoComplete="name" value={guest.fullName} onChange={set("fullName")} aria-invalid={!!errors.fullName} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="email" label="Email" error={errors.email}>
              <input id="guest-email" type="email" className="field" autoComplete="email" value={guest.email} onChange={set("email")} aria-invalid={!!errors.email} />
            </Field>
            <Field id="phone" label="Mobile number" error={errors.phone}>
              <div className="flex">
                <span className="inline-flex h-12 items-center rounded-l-xl border border-r-0 border-ink/15 bg-sand px-3 text-[15px] text-ink-soft">+91</span>
                <input
                  id="guest-phone"
                  type="tel"
                  inputMode="numeric"
                  className="field rounded-l-none"
                  autoComplete="tel-national"
                  value={guest.phone}
                  onChange={set("phone")}
                  aria-invalid={!!errors.phone}
                />
              </div>
            </Field>
          </div>
          <Field id="requests" label="Special requests (optional)">
            <textarea
              id="guest-requests"
              rows={3}
              className="field h-auto py-3"
              placeholder="Early check-in, dietary needs, celebrations…"
              value={guest.requests}
              onChange={set("requests")}
            />
          </Field>

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <Link href={editHref} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
              <Icon name="arrowLeft" className="h-4 w-4" /> Back to hotel
            </Link>
            <Button type="submit" size="lg">
              Continue to review
              <Icon name="arrowRight" className="h-5 w-5" />
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-8 space-y-6">
          <h1 className="font-display text-3xl md:text-4xl">Review and confirm</h1>

          <section className="card divide-y divide-ink/10">
            <ReviewRow title="Lead guest" onEdit={() => setStep(0)}>
              <p className="font-semibold">{guest.fullName}</p>
              <p className="text-ink-muted">
                {guest.email} · +91 {guest.phone}
              </p>
              {guest.requests && <p className="mt-1 text-sm text-ink-muted">Requests: {guest.requests}</p>}
            </ReviewRow>
            <ReviewRow title="Your stay" editHref={editHref}>
              <p className="font-semibold">
                {room.name} at {hotel.name}
              </p>
              <p className="text-ink-muted">
                {formatDate(checkIn)} – {formatDate(checkOut)} · {plural(nights, "night")} · {plural(guests, "guest")}
              </p>
            </ReviewRow>
            <ReviewRow title="Payment">
              <p className="text-ink-soft">
                {realAuth
                  ? "Pay the hotel directly when you arrive. Nothing is charged now, and LocalMiles takes no commission."
                  : "This is a preview with sample data. No payment is collected, and confirming will create a demo booking on this device only."}
              </p>
            </ReviewRow>
          </section>

          {soldOut && (
            <p className="rounded-xl bg-clay-soft p-4 text-sm text-clay" role="alert">
              This room just sold out for part of your stay. <Link href={editHref} className="font-semibold underline">Choose another room or dates</Link>.
            </p>
          )}
          {saveError && (
            <p className="rounded-xl bg-clay-soft p-4 text-sm text-clay" role="alert">
              {saveError}
            </p>
          )}
          <label className="flex cursor-pointer items-start gap-3 text-[15px] text-ink-soft">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 h-4 w-4 accent-forest" />
            <span>I’ve read the hotel’s policies, including free cancellation up to 48 hours before check-in.</span>
          </label>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button type="button" onClick={() => setStep(0)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
              <Icon name="arrowLeft" className="h-4 w-4" /> Edit details
            </button>
            <Button variant="accent" size="lg" onClick={confirm} disabled={!agree || submitting || soldOut}>
              {submitting ? "Confirming…" : `Confirm booking · ${formatPrice(q.total)}`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={`guest-${id}`} className="field-label">
        {label}
      </label>
      {children}
      {error && (
        <p className="mt-1.5 text-sm text-clay" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function ReviewRow({ title, children, onEdit, editHref }: { title: string; children: React.ReactNode; onEdit?: () => void; editHref?: string }) {
  return (
    <div className="flex items-start justify-between gap-4 p-5">
      <div>
        <h2 className="field-label">{title}</h2>
        {children}
      </div>
      {onEdit && (
        <button type="button" onClick={onEdit} className="text-sm font-semibold text-forest hover:text-clay">
          Edit
        </button>
      )}
      {editHref && (
        <Link href={editHref} className="text-sm font-semibold text-forest hover:text-clay">
          Change
        </Link>
      )}
    </div>
  );
}
