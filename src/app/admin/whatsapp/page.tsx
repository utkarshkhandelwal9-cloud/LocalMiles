"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAdmin } from "@/components/admin/useAdmin";
import { PageHeader, Panel } from "@/components/vendor/VendorShell";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { isRealAccountId } from "@/lib/supabase/auth";
import { prettyWhatsApp, toWhatsAppNumber } from "@/lib/whatsappNumbers";

type Num = { phone: string; label: string; lang: string; created_at: string };
type Biz = { id: string; name: string; area: string; status: string; contact_phone: string | null; business_whatsapp_numbers: Num[] };

/**
 * Links shop owners' and staff phones to the WhatsApp bot. Only admins can do this,
 * so nobody can claim a number that isn't theirs. Anyone holding a linked phone can redeem passports for that shop.
 */
export default function WhatsAppNumbers() {
  const { account } = useAdmin();
  const sb = getSupabaseBrowser();
  const real = !!sb && isRealAccountId(account.id);
  const [list, setList] = useState<Biz[] | null>(null);
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState<Record<string, { phone: string; label: string }>>({});
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    if (!sb || !real) return;
    const { data, error: e } = await sb
      .from("businesses")
      .select("id, name, area, status, contact_phone, business_whatsapp_numbers(phone, label, lang, created_at)")
      .eq("is_sample", false)
      .order("name");
    if (e) return setError("Couldn’t load businesses. Is this account an admin in the database?");
    setList((data ?? []) as Biz[]);
  }, [sb, real]);
  useEffect(() => void load(), [load]);

  const link = async (b: Biz, rawPhone: string, label: string) => {
    const phone = toWhatsAppNumber(rawPhone);
    if (!phone) return setError("Enter a mobile number with country code, or a 10-digit Indian mobile.");
    setBusy(b.id);
    setError("");
    const { error: e } = await sb!.from("business_whatsapp_numbers").insert({ phone, business_id: b.id, label: label.trim().slice(0, 40) });
    setBusy("");
    if (e) return setError(/duplicate|unique/i.test(e.message) ? `${prettyWhatsApp(phone)} is already linked to a business. Remove it there first.` : `Couldn’t link the number: ${e.message}`);
    setDrafts((d) => ({ ...d, [b.id]: { phone: "", label: "" } }));
    void load();
  };

  const unlink = async (b: Biz, n: Num) => {
    if (!window.confirm(`Remove ${prettyWhatsApp(n.phone)} from ${b.name}? It will stop redeeming at once.`)) return;
    setBusy(b.id);
    const { error: e } = await sb!.from("business_whatsapp_numbers").delete().eq("phone", n.phone);
    setBusy("");
    if (e) return setError(`Couldn’t remove the number: ${e.message}`);
    void load();
  };

  if (!real) {
    return (
      <div className="space-y-6">
        <PageHeader title="WhatsApp numbers" description="Link shop phones to the LocalMiles WhatsApp bot." />
        <p className="rounded-2xl border border-dashed border-ink/20 bg-white p-8 text-center text-sm text-ink-muted">
          This screen works with real businesses, so it needs a real admin account.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="WhatsApp numbers"
        description="Phones linked here can check and redeem passports for that business by WhatsApp, with no login. Add the owner and any staff who serve guests; remove a number when someone leaves or a phone is lost."
      />
      {error && <p className="rounded-2xl border border-clay/40 bg-clay-soft p-4 text-sm" role="alert">{error}</p>}
      {list === null && !error && <p className="text-sm text-ink-muted">Loading…</p>}
      {list?.length === 0 && <p className="rounded-2xl border border-dashed border-ink/20 bg-white p-8 text-center text-sm text-ink-muted">No businesses have signed up yet.</p>}
      {list?.map((b) => {
        const d = drafts[b.id] ?? { phone: "", label: "" };
        const contact = b.contact_phone ? toWhatsAppNumber(b.contact_phone) : null;
        const contactLinked = !!contact && b.business_whatsapp_numbers.some((n) => n.phone === contact);
        const submit = (e: FormEvent) => (e.preventDefault(), void link(b, d.phone, d.label));
        return (
          <Panel key={b.id} title={b.name} action={<span className="text-xs text-ink-muted">{b.area}{b.status !== "live" && " · not approved yet"}</span>}>
            <div className="space-y-4 p-5 text-sm">
              {b.business_whatsapp_numbers.length === 0 ? (
                <p className="text-ink-muted">No numbers linked.</p>
              ) : (
                <ul className="divide-y divide-ink/10 rounded-xl border border-ink/10">
                  {b.business_whatsapp_numbers.map((n) => (
                    <li key={n.phone} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <span>
                        <span className="font-mono">{prettyWhatsApp(n.phone)}</span>
                        {n.label && <span className="text-ink-muted"> · {n.label}</span>}
                        <span className="text-ink-muted"> · replies in {n.lang === "hi" ? "Hindi" : "English"}</span>
                      </span>
                      <button type="button" disabled={busy === b.id} onClick={() => void unlink(b, n)} className="text-sm font-semibold text-clay disabled:opacity-50">Remove</button>
                    </li>
                  ))}
                </ul>
              )}
              {contact && !contactLinked && (
                <button type="button" disabled={busy === b.id} onClick={() => void link(b, contact, "Owner")} className="rounded-full border border-forest/40 px-4 py-2 font-semibold text-forest hover:bg-forest/5 disabled:opacity-50">
                  Link the sign-up number {prettyWhatsApp(contact)}
                </button>
              )}
              <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
                <label className="flex-1">
                  <span className="sr-only">Phone number</span>
                  <input className="field" inputMode="tel" placeholder="Phone, e.g. 94120 12345" value={d.phone} onChange={(e) => setDrafts((x) => ({ ...x, [b.id]: { ...d, phone: e.target.value } }))} />
                </label>
                <label className="sm:w-48">
                  <span className="sr-only">Who is this</span>
                  <input className="field" placeholder="Who (e.g. Counter staff)" value={d.label} onChange={(e) => setDrafts((x) => ({ ...x, [b.id]: { ...d, label: e.target.value } }))} />
                </label>
                <button type="submit" disabled={busy === b.id || !d.phone.trim()} className="rounded-full bg-forest px-5 py-2 font-semibold text-paper disabled:opacity-40">Link number</button>
              </form>
            </div>
          </Panel>
        );
      })}
    </div>
  );
}
