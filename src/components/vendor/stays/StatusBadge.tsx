import type { BookingStatus } from "@/lib/types";
import { pushBookingStatus } from "@/lib/supabase/vendorSync";
import { getSupabaseBrowser } from "@/lib/supabase/client";

const styles: Record<BookingStatus, { label: string; cls: string }> = {
  confirmed: { label: "Confirmed", cls: "bg-forest/10 text-forest" },
  "checked-in": { label: "In house", cls: "bg-clay text-white" },
  "checked-out": { label: "Checked out", cls: "bg-sand text-ink-soft" },
  cancelled: { label: "Cancelled", cls: "bg-ink/10 text-ink-muted" },
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[status].cls}`}>{styles[status].label}</span>;
}

export function setBookingStatus(update: (fn: (s: import("@/data/seed").AppState) => void) => void, code: string, status: BookingStatus) {
  update((s) => {
    const b = s.bookings.find((x) => x.code === code);
    if (b) b.status = status;
  });
  if (getSupabaseBrowser()) void pushBookingStatus(code, status).catch(() => undefined);
}
