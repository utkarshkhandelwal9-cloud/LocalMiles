"use client";

import { Field, TextInput } from "@/components/auth/Field";
import { isMapsUrl } from "@/lib/maps";

/** Google Maps link input used on every vendor profile (hotels, cafés, activities). */
export function MapsLinkField({ value, onChange, className = "" }: { value: string; onChange: (v: string) => void; className?: string }) {
  const bad = value.trim() !== "" && !isMapsUrl(value);
  return (
    <Field
      label="Google Maps link"
      className={className}
      error={bad ? "Paste the link from Share in Google Maps, e.g. https://maps.app.goo.gl/…" : undefined}
      hint="In Google Maps, open your place, tap Share and copy the link. Travellers use it for directions."
    >
      <TextInput type="url" inputMode="url" placeholder="https://maps.app.goo.gl/…" value={value} onChange={(e) => onChange(e.target.value)} invalid={bad} />
    </Field>
  );
}
