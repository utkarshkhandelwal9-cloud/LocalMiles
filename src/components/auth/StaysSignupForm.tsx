"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { stayTypes, type StayType } from "@/lib/types";
import { hashPassword, realAuth, signUpReal } from "@/lib/auth";
import { newStaysData, starterRoom } from "@/lib/vendorData";
import { CheckEmail } from "./CheckEmail";
import { FormError } from "./CustomerSignupForm";
import { newId, update } from "@/lib/store";
import { clearReferral, referrerFor } from "@/lib/referrals";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Field, TextInput, type Errors } from "./Field";
import { VendorBaseFields, emptyBase, validateBase, type BaseKey, type VendorBase } from "./VendorBaseFields";

type Extra = { propertyType: StayType | ""; totalRooms: string; startingPrice: string; checkIn: string; checkOut: string; description: string };
type ExtraKey = keyof Extra;

export function StaysSignupForm() {
  const router = useRouter();
  const [base, setBase] = useState<VendorBase>(emptyBase);
  const [extra, setExtra] = useState<Extra>({ propertyType: "", totalRooms: "", startingPrice: "", checkIn: "13:00", checkOut: "11:00", description: "" });
  const [errors, setErrors] = useState<Errors<BaseKey | ExtraKey>>({});
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [formError, setFormError] = useState("");

  const setX = (k: ExtraKey, v: string) => {
    setExtra((x) => ({ ...x, [k]: v }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: Errors<BaseKey | ExtraKey> = validateBase(base);
    if (!extra.propertyType) found.propertyType = "Choose your property type.";
    if (!(Number(extra.totalRooms) > 0)) found.totalRooms = "How many rooms or beds can guests book?";
    if (!(Number(extra.startingPrice) >= 300)) found.startingPrice = "Enter a nightly price of at least ₹300.";
    setErrors(found);
    if (Object.keys(found).length) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setBusy(true);
    const fmt = (t: string) => {
      const [h, m] = t.split(":").map(Number);
      return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
    };
    if (realAuth) {
      const res = await signUpReal({
        email: base.email, password: base.password, name: base.ownerName, phone: base.phone, role: "vendor", track: "stays", redirectPath: "/vendor/stays?welcome=1",
        listing: {
          name: base.businessName.trim(), type: extra.propertyType, destination: base.destinationSlug, area: base.area.trim(), address: base.address.trim(),
          maps_url: base.mapsUrl.trim(), description: extra.description.trim(), check_in: fmt(extra.checkIn), check_out: fmt(extra.checkOut),
          rooms: String(Number(extra.totalRooms)), price: String(Number(extra.startingPrice)),
        },
      });
      setBusy(false);
      if (!res.ok) return setFormError(res.error);
      clearReferral();
      if (!res.account) return setSentTo(base.email.trim());
      return router.push("/vendor/stays?welcome=1");
    }
    const id = newId("vend");
    const passwordHash = await hashPassword(id, base.password);
    update((s) => {
      s.accounts.push({ id, role: "vendor", track: "stays", name: base.ownerName.trim(), email: base.email.trim(), phone: base.phone.trim(), passwordHash, createdAt: new Date().toISOString(), referredBy: referrerFor(s, "vendor") });
      s.stays[id] = newStaysData({
        name: base.businessName.trim(), type: extra.propertyType, destinationSlug: base.destinationSlug, area: base.area.trim(), address: base.address.trim(),
        mapsUrl: base.mapsUrl.trim(), description: extra.description.trim(), checkIn: fmt(extra.checkIn), checkOut: fmt(extra.checkOut),
        email: base.email.trim(), phone: base.phone.trim(), rooms: [starterRoom(extra.propertyType, Number(extra.totalRooms), Number(extra.startingPrice))],
      });
      s.sessionId = id;
    });
    clearReferral();
    router.push("/vendor/stays?welcome=1");
  };

  if (sentTo) return <CheckEmail email={sentTo} loginHref="/login/vendor" />;

  return (
    <form onSubmit={submit} noValidate className="space-y-10">
      <TrackHeader icon="building" title="Hotels & Stays" body="Register your property to take zero-commission bookings." />
      <VendorBaseFields value={base} errors={errors} nameLabel="Property name" onChange={(k, v) => (setBase((x) => ({ ...x, [k]: v })), setErrors((x) => ({ ...x, [k]: undefined })))} />

      <fieldset className="space-y-4">
        <legend className="mb-1 font-display text-2xl">Property details</legend>
        <Field label="Property type" error={errors.propertyType}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {stayTypes.map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setX("propertyType", t)}
                aria-pressed={extra.propertyType === t}
                className={`h-11 rounded-xl border text-[15px] font-medium transition-colors ${extra.propertyType === t ? "border-forest bg-forest text-paper" : "border-ink/15 bg-white hover:border-ink/40"}`}
              >
                {t}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={extra.propertyType === "Hostel" ? "Number of beds" : "Number of rooms"} error={errors.totalRooms}>
            <TextInput type="number" min={1} inputMode="numeric" value={extra.totalRooms} onChange={(e) => setX("totalRooms", e.target.value)} invalid={!!errors.totalRooms} />
          </Field>
          <Field label="Starting nightly price (₹)" error={errors.startingPrice}>
            <TextInput type="number" min={300} inputMode="numeric" value={extra.startingPrice} onChange={(e) => setX("startingPrice", e.target.value)} invalid={!!errors.startingPrice} />
          </Field>
          <Field label="Check-in from">
            <TextInput type="time" value={extra.checkIn} onChange={(e) => setX("checkIn", e.target.value)} />
          </Field>
          <Field label="Check-out by">
            <TextInput type="time" value={extra.checkOut} onChange={(e) => setX("checkOut", e.target.value)} />
          </Field>
        </div>
        <Field label="Short description (optional)">
          <textarea rows={3} className="field h-auto py-3" value={extra.description} onChange={(e) => setX("description", e.target.value)} placeholder="What makes your stay special?" />
        </Field>
      </fieldset>

      {formError && <FormError text={formError} />}
      <SubmitRow busy={busy} label="Create hotel account" />
    </form>
  );
}

export function TrackHeader({ icon, title, body }: { icon: "building" | "compass"; title: string; body: string }) {
  return (
    <div>
      <Link href="/signup/vendor" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink">
        <Icon name="arrowLeft" className="h-4 w-4" /> Change category
      </Link>
      <div className="mt-4 flex items-center gap-3">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-forest text-paper">
          <Icon name={icon} className="h-5 w-5" />
        </span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-clay">Vendor signup · {title}</p>
          <p className="text-ink-muted">{body}</p>
        </div>
      </div>
    </div>
  );
}

export function SubmitRow({ busy, label }: { busy: boolean; label: string }) {
  return (
    <div className="space-y-3 border-t border-ink/10 pt-6">
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? "Creating account…" : label}
      </Button>
      <p className="text-center text-sm text-ink-muted">
        Already registered?{" "}
        <Link href="/login/vendor" className="font-semibold text-forest underline underline-offset-4">
          Vendor login
        </Link>
      </p>
    </div>
  );
}
