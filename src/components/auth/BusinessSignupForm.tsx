"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { businessTypes, type BusinessType } from "@/lib/types";
import { hashPassword, realAuth, signUpReal } from "@/lib/auth";
import { newBusinessData } from "@/lib/vendorData";
import { CheckEmail } from "./CheckEmail";
import { FormError } from "./CustomerSignupForm";
import { newId, update } from "@/lib/store";
import { clearReferral, referrerFor } from "@/lib/referrals";
import { Field, TextInput, type Errors } from "./Field";
import { VendorBaseFields, emptyBase, validateBase, type BaseKey, type VendorBase } from "./VendorBaseFields";
import { SubmitRow, TrackHeader } from "./StaysSignupForm";

type Extra = { businessType: BusinessType | ""; hours: string; description: string };
type ExtraKey = keyof Extra;

export function BusinessSignupForm() {
  const router = useRouter();
  const [base, setBase] = useState<VendorBase>(emptyBase);
  const [extra, setExtra] = useState<Extra>({ businessType: "", hours: "", description: "" });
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
    if (!extra.businessType) found.businessType = "Choose what kind of business you run.";
    if (extra.hours.trim().length < 3) found.hours = "Add your opening hours, e.g. Daily, 9 AM – 9 PM.";
    setErrors(found);
    if (Object.keys(found).length) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setBusy(true);
    if (realAuth) {
      const res = await signUpReal({
        email: base.email, password: base.password, name: base.ownerName, phone: base.phone, role: "vendor", track: "business", redirectPath: "/vendor/business?welcome=1",
        listing: {
          name: base.businessName.trim(), type: extra.businessType, destination: base.destinationSlug, area: base.area.trim(), address: base.address.trim(),
          maps_url: base.mapsUrl.trim(), description: extra.description.trim(), hours: extra.hours.trim(),
        },
      });
      setBusy(false);
      if (!res.ok) return setFormError(res.error);
      clearReferral();
      if (!res.account) return setSentTo(base.email.trim());
      return router.push("/vendor/business?welcome=1");
    }
    const id = newId("vend");
    const passwordHash = await hashPassword(id, base.password);
    update((s) => {
      s.accounts.push({ id, role: "vendor", track: "business", name: base.ownerName.trim(), email: base.email.trim(), phone: base.phone.trim(), passwordHash, createdAt: new Date().toISOString(), referredBy: referrerFor(s, "vendor") });
      s.businesses[id] = newBusinessData(
        { name: base.businessName.trim(), type: extra.businessType, destinationSlug: base.destinationSlug, area: base.area.trim(), address: base.address.trim(),
          mapsUrl: base.mapsUrl.trim(), description: extra.description.trim(), hours: extra.hours.trim(), email: base.email.trim(), phone: base.phone.trim() },
        s.platform.settings.defaultRadiusM,
      );
      s.sessionId = id;
    });
    clearReferral();
    router.push("/vendor/business?welcome=1");
  };

  if (sentTo) return <CheckEmail email={sentTo} loginHref="/login/vendor" />;

  return (
    <form onSubmit={submit} noValidate className="space-y-10">
      <TrackHeader icon="compass" title="Activities & Businesses" body="Offer perks to our guests and welcome them with their Digital Passport." />
      <VendorBaseFields value={base} errors={errors} nameLabel="Business name" onChange={(k, v) => (setBase((x) => ({ ...x, [k]: v })), setErrors((x) => ({ ...x, [k]: undefined })))} />

      <fieldset className="space-y-4">
        <legend className="mb-1 font-display text-2xl">Business details</legend>
        <Field label="Business type" error={errors.businessType}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {businessTypes.map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setX("businessType", t)}
                aria-pressed={extra.businessType === t}
                className={`min-h-11 rounded-xl border px-2 py-2 text-[15px] font-medium transition-colors ${extra.businessType === t ? "border-forest bg-forest text-paper" : "border-ink/15 bg-white hover:border-ink/40"}`}
              >
                {t}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Opening hours" error={errors.hours}>
          <TextInput value={extra.hours} onChange={(e) => setX("hours", e.target.value)} placeholder="e.g. Daily, 8 AM – 9 PM" invalid={!!errors.hours} />
        </Field>
        <Field label="Short description (optional)">
          <textarea rows={3} className="field h-auto py-3" value={extra.description} onChange={(e) => setX("description", e.target.value)} placeholder="What do travellers love about you?" />
        </Field>
      </fieldset>

      {formError && <FormError text={formError} />}
      <SubmitRow busy={busy} label="Create partner account" />
    </form>
  );
}
