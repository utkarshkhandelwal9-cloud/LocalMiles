import type { Booking, Destination, Hotel } from "@/lib/types";
import { formatDate, plural } from "@/lib/format";
import { passportStatus, splitCode, type PassportStatus } from "@/lib/passport";
import { BrandLockup } from "@/components/layout/BrandMark";
import { CopyCode } from "./CopyCode";
import { PassportQR } from "./PassportQR";
import { Icon } from "@/components/ui/Icon";

const statusLabel: Record<PassportStatus, string> = {
  upcoming: "Activates at check-in",
  active: "Active now",
  completed: "Stay completed",
  deactivated: "Deactivated · booking cancelled",
};

export function PassportCard({
  booking,
  hotel,
  destination,
  perkCount,
  locked = false,
}: {
  booking: Booking & { status?: string };
  hotel: Hotel;
  destination: Destination;
  perkCount: number;
  /** Perks need a yearly membership; the booking itself stands either way. */
  locked?: boolean;
}) {
  const status = passportStatus(booking);
  const [a, b] = splitCode(booking.code);

  return (
    <article aria-label="Digital Passport" className="relative overflow-hidden rounded-[1.5rem] bg-forest text-paper shadow-[0_30px_80px_-30px_rgba(21,41,35,0.8)]">
      {/* faint contour pattern for a document feel */}
      <svg aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 text-paper/[0.06]" viewBox="0 0 200 200" fill="none" stroke="currentColor">
        {Array.from({ length: 9 }, (_, i) => (
          <circle key={i} cx="100" cy="100" r={20 + i * 10} strokeWidth="1" />
        ))}
      </svg>

      <div className="relative p-6 md:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-paper/60">Digital Passport</p>
            <div className="mt-3">
              <BrandLockup tone="light" eye="#1F3A32" />
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              status === "active" ? "bg-clay text-white" : status === "upcoming" ? "bg-paper/15 text-paper" : "bg-paper/10 text-paper/70"
            }`}
          >
            {status === "active" && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
            {locked && status !== "deactivated" ? "Perks locked" : statusLabel[status]}
          </span>
        </div>

        <div className="mt-8 flex flex-col gap-6">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-paper/60">Passport code</p>
            <p className="mt-2 font-mono text-[2.6rem] font-bold leading-none tracking-[0.12em] sm:text-6xl" aria-label={`Code ${booking.code.split("").join(" ")}`}>
              {a}
              <span className="mx-2 text-paper/35 sm:mx-3">·</span>
              {b}
            </p>
            <div className="mt-4">
              <CopyCode code={booking.code} />
            </div>
          </div>
          {status !== "deactivated" && locked && (
            <p className="flex items-center gap-3 rounded-xl border border-dashed border-paper/30 p-4 text-sm text-paper/80">
              <Icon name="lock" className="h-6 w-6 shrink-0" />
              Unlock your passport to get the QR code partners scan.
            </p>
          )}
          {status !== "deactivated" && !locked && (
            <div className="flex items-center gap-4">
              <PassportQR code={booking.code} size={124} className="shrink-0" />
              <p className="max-w-[14rem] text-sm text-paper/75">Show this QR code at partner cafés, activities and your hotel. They scan it instead of typing the code.</p>
            </div>
          )}
        </div>

        <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-4">
          <Field label="Holder" value={booking.guest.fullName} />
          <Field label="Destination" value={destination.name} />
          <Field label="Valid from" value={formatDate(booking.checkIn)} />
          <Field label="Valid until" value={formatDate(booking.checkOut)} />
        </dl>
      </div>

      <div className="relative h-4">
        <div className="absolute inset-x-6 top-1/2 border-t border-dashed border-paper/25" />
        <span className="absolute -left-2 top-0 h-4 w-4 rounded-full bg-paper" />
        <span className="absolute -right-2 top-0 h-4 w-4 rounded-full bg-paper" />
      </div>

      <div className="relative flex flex-col gap-1 p-6 text-sm text-paper/80 sm:flex-row sm:items-center sm:justify-between md:px-8">
        <p>
          Staying at <span className="font-semibold text-paper">{hotel.name}</span>, {hotel.area}
        </p>
        <p className="font-semibold text-paper">{plural(perkCount, "local perk")} {locked ? "waiting" : "unlocked"}</p>
      </div>
    </article>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-[0.18em] text-paper/55">{label}</dt>
      <dd className="mt-1 font-medium text-paper">{value}</dd>
    </div>
  );
}
