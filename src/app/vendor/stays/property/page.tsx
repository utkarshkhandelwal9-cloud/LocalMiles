"use client";

import { useState, type FormEvent } from "react";
import { destinations } from "@/data/destinations";
import { stayTypes, type StayProperty, type StayType } from "@/lib/types";
import { updateStays, useStays } from "@/components/vendor/stays/useStays";
import { PageHeader, Panel } from "@/components/vendor/VendorShell";
import { Field, TextInput, emailOk, phoneOk } from "@/components/auth/Field";
import { FormFooter } from "@/components/account/AccountSettings";
import { isMapsUrl } from "@/lib/maps";
import { MapsLinkField } from "@/components/vendor/MapsLinkField";

export default function PropertyProfile() {
  const { account, data } = useStays();
  const [p, setP] = useState<StayProperty>(data.property);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof StayProperty>(k: K, v: StayProperty[K]) => (setP((x) => ({ ...x, [k]: v })), setMsg(null));

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (p.name.trim().length < 2) return setMsg({ ok: false, text: "Property name is required." });
    if (!emailOk(p.contactEmail) || !phoneOk(p.contactPhone)) return setMsg({ ok: false, text: "Check the contact email and phone." });
    if (p.mapsUrl && !isMapsUrl(p.mapsUrl)) return setMsg({ ok: false, text: "The Google Maps link doesn’t look right. Copy it from Share in Google Maps." });
    updateStays(account.id, (d) => {
      d.property = { ...d.property, ...p, mapsUrl: p.mapsUrl?.trim() || undefined, photos: d.property.photos, amenities: d.property.amenities, verification: d.property.verification };
    });
    setMsg({ ok: true, text: "Property profile saved." });
  };

  return (
    <form onSubmit={save} noValidate>
      <PageHeader title="Property profile" description="What guests see about your property on its listing page." />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="About the property">
          <div className="space-y-4 p-5">
            <Field label="Property name">
              <TextInput value={p.name} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field label="Property type">
              <select className="field" value={p.type} onChange={(e) => set("type", e.target.value as StayType)}>
                {stayTypes.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Description" hint="Two short paragraphs work best.">
              <textarea rows={8} className="field h-auto py-3" value={p.description} onChange={(e) => set("description", e.target.value)} />
            </Field>
          </div>
        </Panel>
        <div className="space-y-6">
          <Panel title="Location">
            <div className="space-y-4 p-5">
              <Field label="Town">
                <select className="field" value={p.destinationSlug} onChange={(e) => set("destinationSlug", e.target.value)} disabled={p.status === "live"}>
                  {destinations.map((d) => (
                    <option key={d.slug} value={d.slug}>{d.name}, {d.region}</option>
                  ))}
                </select>
              </Field>
              {p.status === "live" && <p className="-mt-2 text-xs text-ink-muted">Live properties can’t change town. Contact support to move a listing.</p>}
              <Field label="Area">
                <TextInput value={p.area} onChange={(e) => set("area", e.target.value)} />
              </Field>
              <Field label="Street address">
                <TextInput value={p.address} onChange={(e) => set("address", e.target.value)} />
              </Field>
              <MapsLinkField value={p.mapsUrl ?? ""} onChange={(v) => set("mapsUrl", v)} />
            </div>
          </Panel>
          <Panel title="Stay rules & contact">
            <div className="grid grid-cols-2 gap-4 p-5">
              <Field label="Check-in from">
                <TextInput value={p.checkIn} onChange={(e) => set("checkIn", e.target.value)} />
              </Field>
              <Field label="Check-out by">
                <TextInput value={p.checkOut} onChange={(e) => set("checkOut", e.target.value)} />
              </Field>
              <Field label="Reservations email" className="col-span-2">
                <TextInput type="email" value={p.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} />
              </Field>
              <Field label="Reservations phone" className="col-span-2">
                <TextInput type="tel" value={p.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} />
              </Field>
            </div>
          </Panel>
        </div>
      </div>
      <div className="sticky bottom-0 mt-6 border-t border-ink/10 bg-[#F1EDE5] py-4">
        <FormFooter msg={msg} label="Save profile" />
      </div>
    </form>
  );
}
