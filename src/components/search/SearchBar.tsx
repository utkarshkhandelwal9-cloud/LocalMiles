"use client";

import { useRouter } from "next/navigation";
import { isLive } from "@/lib/launch";
import { useState, type FormEvent } from "react";
import { destinations } from "@/data/destinations";
import { defaultStayDates } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { StayFields, type StayValue } from "./StayFields";

export function SearchBar({
  initial,
  variant = "hero",
}: {
  initial?: Partial<StayValue & { destination: string }>;
  variant?: "hero" | "inline";
}) {
  const router = useRouter();
  const [destination, setDestination] = useState(initial?.destination ?? "");
  const [stay, setStay] = useState<StayValue>(() => {
    const d = defaultStayDates();
    return { checkIn: initial?.checkIn || d.checkIn, checkOut: initial?.checkOut || d.checkOut, guests: initial?.guests || 2 };
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (destination) params.set("destination", destination);
    params.set("checkIn", stay.checkIn);
    params.set("checkOut", stay.checkOut);
    params.set("guests", String(stay.guests));
    router.push(`/hotels?${params.toString()}`);
  };

  return (
    <form
      onSubmit={submit}
      role="search"
      aria-label="Search hotels"
      className={`grid gap-3 md:grid-cols-[1.4fr_1fr_1fr_0.9fr_auto] md:items-end ${
        variant === "hero" ? "rounded-2xl bg-paper p-4 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.45)] md:p-5" : "card p-4"
      }`}
    >
      <label className="block">
        <span className="field-label">Where to?</span>
        <div className="relative">
          <Icon name="pin" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" />
          <select className="field appearance-none pl-10" value={destination} onChange={(e) => setDestination(e.target.value)}>
            <option value="">All destinations</option>
            {destinations.map((d) => (
              <option key={d.slug} value={d.slug} disabled={!isLive(d.slug)}>
                {d.name}, {d.region}
                {isLive(d.slug) ? "" : " (coming soon)"}
              </option>
            ))}
          </select>
        </div>
      </label>
      <StayFields value={stay} onChange={setStay} />
      <Button type="submit" variant="accent" size="lg" className="w-full md:w-auto">
        <Icon name="search" className="h-5 w-5" />
        Search
      </Button>
    </form>
  );
}
