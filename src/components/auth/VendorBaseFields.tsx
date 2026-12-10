"use client";

import { destinations } from "@/data/destinations";
import { Field, TextInput, emailOk, passwordOk, phoneOk, type Errors } from "./Field";
import { emailTaken } from "@/lib/auth";
import { isMapsUrl } from "@/lib/maps";
import { ReferralBanner } from "./ReferralBanner";

export interface VendorBase {
  businessName: string;
  ownerName: string;
  email: string;
  phone: string;
  password: string;
  destinationSlug: string;
  area: string;
  address: string;
  mapsUrl: string;
}
export type BaseKey = keyof VendorBase;

export const emptyBase: VendorBase = { businessName: "", ownerName: "", email: "", phone: "", password: "", destinationSlug: "", area: "", address: "", mapsUrl: "" };

export function validateBase(v: VendorBase): Errors<BaseKey> {
  const e: Errors<BaseKey> = {};
  if (v.businessName.trim().length < 2) e.businessName = "Please enter your business name.";
  if (v.ownerName.trim().length < 2) e.ownerName = "Please enter the owner or manager’s name.";
  if (!emailOk(v.email)) e.email = "Please enter a valid email.";
  else if (emailTaken(v.email)) e.email = "This email is already registered. Try Vendor login.";
  if (!phoneOk(v.phone)) e.phone = "Please enter a 10-digit phone number.";
  if (!passwordOk(v.password)) e.password = "Use at least 8 characters.";
  if (!v.destinationSlug) e.destinationSlug = "Choose the town you operate in.";
  if (v.area.trim().length < 2) e.area = "Add your area or neighbourhood.";
  if (v.mapsUrl.trim() && !isMapsUrl(v.mapsUrl)) e.mapsUrl = "Paste the link from Share in Google Maps, e.g. https://maps.app.goo.gl/…";
  return e;
}

/** Details every vendor gives, whichever track they chose. */
export function VendorBaseFields({
  value,
  errors,
  onChange,
  nameLabel,
}: {
  value: VendorBase;
  errors: Errors<BaseKey>;
  onChange: (k: BaseKey, v: string) => void;
  nameLabel: string;
}) {
  const bind = (k: BaseKey) => ({
    value: value[k],
    invalid: !!errors[k],
    onChange: (e: { target: { value: string } }) => onChange(k, e.target.value),
  });
  return (
    <>
      <ReferralBanner role="vendor" />
      <fieldset className="space-y-4">
        <legend className="mb-1 font-display text-2xl">Business</legend>
        <Field label={nameLabel} error={errors.businessName}>
          <TextInput {...bind("businessName")} autoComplete="organization" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Location (town)" error={errors.destinationSlug}>
            <select className={`field ${errors.destinationSlug ? "border-clay" : ""}`} value={value.destinationSlug} onChange={(e) => onChange("destinationSlug", e.target.value)}>
              <option value="">Choose a town</option>
              {destinations.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name}, {d.region}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Area / neighbourhood" error={errors.area}>
            <TextInput {...bind("area")} placeholder="e.g. Tapovan" />
          </Field>
        </div>
        <Field label="Street address (optional)">
          <TextInput {...bind("address")} autoComplete="street-address" />
        </Field>
        <Field label="Google Maps link (optional)" error={errors.mapsUrl} hint="In Google Maps, open your place, tap Share and copy the link. Travellers use it for directions.">
          <TextInput {...bind("mapsUrl")} type="url" inputMode="url" placeholder="https://maps.app.goo.gl/…" />
        </Field>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-1 font-display text-2xl">Your login</legend>
        <Field label="Owner / manager name" error={errors.ownerName}>
          <TextInput {...bind("ownerName")} autoComplete="name" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" error={errors.email}>
            <TextInput type="email" {...bind("email")} autoComplete="email" />
          </Field>
          <Field label="Phone number" error={errors.phone}>
            <TextInput type="tel" inputMode="numeric" {...bind("phone")} autoComplete="tel-national" />
          </Field>
        </div>
        <Field label="Password" error={errors.password} hint="At least 8 characters.">
          <TextInput type="password" {...bind("password")} autoComplete="new-password" />
        </Field>
      </fieldset>
    </>
  );
}
