"use client";

import { useState, type FormEvent } from "react";
import type { Offer, OfferKind } from "@/lib/types";
import { addDays, toISODate, todayISO } from "@/lib/format";
import { Field, TextInput } from "@/components/auth/Field";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/vendor/VendorShell";

export type OfferDraft = Omit<Offer, "id" | "createdAt">;

export const offerTemplates: { key: string; label: string; hint: string; draft: Pick<OfferDraft, "kind" | "title" | "description"> }[] = [
  { key: "percent", label: "10% discount", hint: "Money off the bill", draft: { kind: "percent", title: "10% off your bill", description: "Ten percent off your total bill." } },
  { key: "dessert", label: "Complimentary dessert", hint: "A free dessert with a meal", draft: { kind: "complimentary", title: "Complimentary dessert", description: "A dessert of your choice on the house with any main course." } },
  { key: "cookie", label: "Free cookie", hint: "A small treat with an order", draft: { kind: "complimentary", title: "Free cookie with any coffee", description: "A freshly baked cookie with any hot or cold coffee." } },
  { key: "activity", label: "Special activity pricing", hint: "An upgrade or lower price", draft: { kind: "special-price", title: "Special price for passport holders", description: "Describe the upgrade or price, e.g. the longer run at the shorter run’s price." } },
  { key: "custom", label: "Custom offer", hint: "Write your own", draft: { kind: "custom", title: "", description: "" } },
];

export function emptyDraft(): OfferDraft {
  return {
    kind: "percent",
    title: "",
    description: "",
    terms: "Show your Digital Passport code before you order or pay.",
    validFrom: todayISO(),
    validUntil: toISODate(addDays(new Date(), 90)),
    active: true,
    perPassportLimit: 1,
    totalLimit: null,
    zoneIds: [],
    combinable: false,
  };
}

/** Create / edit an offer. Validity and limits are part of every offer. */
export function OfferForm({ initial, submitLabel, onSubmit, showTemplates, zoneOptions = [] }: { initial: OfferDraft; submitLabel: string; onSubmit: (d: OfferDraft) => void; showTemplates?: boolean; zoneOptions?: { id: string; name: string }[] }) {
  const [d, setD] = useState<OfferDraft>(initial);
  const [template, setTemplate] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof OfferDraft>(k: K, v: OfferDraft[K]) => setD((x) => ({ ...x, [k]: v }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (d.title.trim().length < 3) err.title = "Give the offer a short title.";
    if (d.description.trim().length < 5) err.description = "Describe what the guest gets.";
    if (!d.validFrom || !d.validUntil || d.validUntil < d.validFrom) err.validity = "The end date must be on or after the start date.";
    if (d.perPassportLimit !== null && d.perPassportLimit < 1) err.limits = "Limits must be at least 1.";
    if (d.totalLimit !== null && d.totalLimit < 1) err.limits = "Limits must be at least 1.";
    setErrors(err);
    if (Object.keys(err).length) return;
    onSubmit({ ...d, title: d.title.trim(), description: d.description.trim(), terms: d.terms.trim() });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {showTemplates && (
        <Panel title="1. Pick an offer type">
          <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5">
            {offerTemplates.map((t) => (
              <button
                key={t.key}
                type="button"
                aria-pressed={template === t.key}
                onClick={() => {
                  setTemplate(t.key);
                  setD((x) => ({ ...x, ...t.draft }));
                }}
                className={`rounded-xl border p-4 text-left transition-colors ${template === t.key ? "border-forest bg-forest/5 ring-1 ring-forest" : "border-ink/15 hover:border-ink/40"}`}
              >
                <span className="block font-semibold">{t.label}</span>
                <span className="mt-1 block text-xs text-ink-muted">{t.hint}</span>
              </button>
            ))}
          </div>
        </Panel>
      )}

      <Panel title={showTemplates ? "2. Describe the offer" : "Offer details"}>
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <Field label="Title" error={errors.title} className="md:col-span-2">
            <TextInput value={d.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Free cookie with any coffee" />
          </Field>
          <Field label="What the guest gets" error={errors.description} className="md:col-span-2">
            <textarea rows={3} className="field h-auto py-3" value={d.description} onChange={(e) => set("description", e.target.value)} />
          </Field>
          <Field label="Terms" hint="Optional. One or two short conditions." className="md:col-span-2">
            <textarea rows={2} className="field h-auto py-3" value={d.terms} onChange={(e) => set("terms", e.target.value)} />
          </Field>
        </div>
      </Panel>

      <Panel title={showTemplates ? "3. Validity & limits" : "Validity & limits"}>
        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Starts">
            <TextInput type="date" value={d.validFrom} onChange={(e) => set("validFrom", e.target.value)} />
          </Field>
          <Field label="Ends" error={errors.validity}>
            <TextInput type="date" min={d.validFrom} value={d.validUntil} onChange={(e) => set("validUntil", e.target.value)} />
          </Field>
          <LimitField label="Uses per passport" value={d.perPassportLimit} onChange={(v) => set("perPassportLimit", v)} />
          <LimitField label="Total uses" value={d.totalLimit} onChange={(v) => set("totalLimit", v)} />
          {errors.limits && <p className="text-sm text-clay sm:col-span-2 lg:col-span-4">{errors.limits}</p>}
          <fieldset className="sm:col-span-2 lg:col-span-4">
            <legend className="field-label">Clubbing with other offers</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { v: true, title: "Can be clubbed", body: "Guests can use this together with your other clubbable offers in one visit." },
                { v: false, title: "Can’t be clubbed", body: "One offer per bill. It can’t be used with any other offer or discount." },
              ].map((o) => (
                <button key={o.title} type="button" aria-pressed={!!d.combinable === o.v} onClick={() => set("combinable", o.v)} className={`rounded-xl border p-3 text-left ${!!d.combinable === o.v ? "border-forest bg-forest/5" : "border-ink/15 hover:border-ink/40"}`}>
                  <span className="block font-semibold">{o.title}</span>
                  <span className="block text-sm text-ink-muted">{o.body}</span>
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-ink-muted">Shown to travellers on your page, and enforced when you redeem at the counter.</p>
          </fieldset>
          <fieldset className="sm:col-span-2 lg:col-span-4">
            <legend className="field-label">Show to travellers nearby in</legend>
            {zoneOptions.length === 0 ? (
              <p className="text-sm text-ink-muted">Choose your zones under <a href="/vendor/business/location" className="font-semibold text-forest">Location &amp; geofencing</a> first.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {zoneOptions.map((z) => {
                  const on = (d.zoneIds ?? []).includes(z.id);
                  return (
                    <button key={z.id} type="button" aria-pressed={on} onClick={() => set("zoneIds", on ? (d.zoneIds ?? []).filter((x) => x !== z.id) : [...(d.zoneIds ?? []), z.id])} className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-forest bg-forest text-paper" : "border-ink/15 hover:border-ink/40"}`}>
                      {z.name}
                    </button>
                  );
                })}
                <span className="self-center text-xs text-ink-muted">{(d.zoneIds ?? []).length ? "" : "None picked: shown in all your zones."}</span>
              </div>
            )}
          </fieldset>
          <label className="flex items-center gap-3 text-sm sm:col-span-2 lg:col-span-4">
            <input type="checkbox" checked={d.active} onChange={(e) => set("active", e.target.checked)} className="h-4 w-4 accent-forest" />
            Offer is active (guests can see and use it)
          </label>
        </div>
      </Panel>

      <div className="flex justify-end">
        <Button type="submit" size="lg">{submitLabel}</Button>
      </div>
    </form>
  );
}

export function LimitField({ label, value, onChange, compact }: { label: string; value: number | null; onChange: (v: number | null) => void; compact?: boolean }) {
  const unlimited = value === null;
  const input = (
    <div className="flex items-center gap-2">
      <input
        type="number"
        min={1}
        disabled={unlimited}
        value={unlimited ? "" : value}
        placeholder="∞"
        onChange={(e) => onChange(e.target.value === "" ? 1 : Math.max(1, Math.round(Number(e.target.value))))}
        aria-label={label}
        className={`field ${compact ? "h-9 w-20" : "w-24"} disabled:bg-sand/40`}
      />
      <label className="flex items-center gap-1.5 whitespace-nowrap text-xs text-ink-soft">
        <input type="checkbox" checked={unlimited} onChange={(e) => onChange(e.target.checked ? null : 1)} className="h-3.5 w-3.5 accent-forest" />
        No limit
      </label>
    </div>
  );
  if (compact) return input;
  return (
    <div>
      <span className="field-label">{label}</span>
      {input}
    </div>
  );
}
