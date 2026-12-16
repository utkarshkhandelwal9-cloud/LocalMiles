"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useBusiness } from "@/components/vendor/business/useBusiness";
import { PageHeader, Panel } from "@/components/vendor/VendorShell";
import { Icon } from "@/components/ui/Icon";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { isRealVendor } from "@/lib/supabase/vendorSync";
import { BOT_NUMBER, prettyWhatsApp } from "@/lib/whatsappNumbers";

type Num = { phone: string; label: string; lang: string };

/** The shop's view of the WhatsApp bot: which phones can redeem, and how to use it. */
export default function BusinessWhatsApp() {
  const { account, data } = useBusiness();
  const real = isRealVendor(account.id);
  const [nums, setNums] = useState<Num[] | null>(null);

  useEffect(() => {
    const sb = getSupabaseBrowser();
    if (!sb || !real) return;
    void sb
      .from("business_whatsapp_numbers")
      .select("phone, label, lang, businesses!inner(owner_id)")
      .eq("businesses.owner_id", account.id)
      .then(({ data: rows }) => setNums((rows ?? []) as unknown as Num[]));
  }, [real, account.id]);

  const steps = [
    { title: "Save our number", body: BOT_NUMBER ? `Save ${prettyWhatsApp(BOT_NUMBER)} as “LocalMiles” in your phone.` : "We’ll send you the LocalMiles WhatsApp number when your phone is linked." },
    { title: "Send the guest’s code", body: "Type or paste the 8-character passport code, like K7QM 4XPA. Spaces and small letters are fine." },
    { title: "Pick the offer", body: "You’ll see the guest’s first name and the offers they can use today. Tap one, then Redeem." },
    { title: "Give the perk", body: "The guest’s passport updates at once, and the redemption shows in your history here." },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="WhatsApp" description="Redeem passports from WhatsApp, with no login. Same rules and history as the website." />

      <Panel title="Phones that can redeem">
        <div className="space-y-3 p-5 text-sm">
          {!real && <p className="text-ink-muted">Shown for real businesses. In this preview, try the bot on the demo page below.</p>}
          {real && nums === null && <p className="text-ink-muted">Loading…</p>}
          {real && nums?.length === 0 && (
            <p>
              No phones linked yet. LocalMiles links your number after your business is approved, usually the one you signed up with
              {data.profile.contactPhone ? <> ({data.profile.contactPhone})</> : null}. Need staff phones added or a number removed? Write to us from your registered email.
            </p>
          )}
          {nums && nums.length > 0 && (
            <ul className="divide-y divide-ink/10 rounded-xl border border-ink/10">
              {nums.map((n) => (
                <li key={n.phone} className="flex justify-between gap-3 px-4 py-2.5">
                  <span className="font-mono">{prettyWhatsApp(n.phone)}</span>
                  <span className="text-ink-muted">{[n.label, n.lang === "hi" ? "Hindi" : "English"].filter(Boolean).join(" · ")}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-ink-muted">Anyone with a linked phone can redeem for your business. Ask us to remove a number when staff leave or a phone is lost.</p>
        </div>
      </Panel>

      <Panel title="How it works">
        <ol className="grid gap-4 p-5 sm:grid-cols-2">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest text-sm font-semibold text-paper">{i + 1}</span>
              <span className="text-sm">
                <span className="block font-semibold">{s.title}</span>
                <span className="text-ink-soft">{s.body}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="border-t border-ink/10 px-5 py-4 text-sm">
          <p><span className="font-semibold">हिंदी में चाहिए?</span> Send <span className="font-mono">Hindi</span> to the bot and it replies in Hindi from then on. Send <span className="font-mono">English</span> to switch back.</p>
          <p className="mt-2"><span className="font-semibold">Today’s total:</span> send <span className="font-mono">today</span>.</p>
        </div>
      </Panel>

      <Link href="/demo/whatsapp" className="flex items-center justify-between gap-4 rounded-2xl border border-ink/10 bg-white p-5 hover:border-ink/25">
        <span>
          <span className="block font-semibold">Try the bot</span>
          <span className="mt-1 block text-sm text-ink-soft">A preview that works like the real chat. No messages are sent.</span>
        </span>
        <Icon name="arrowRight" className="h-5 w-5 shrink-0" />
      </Link>
    </div>
  );
}
