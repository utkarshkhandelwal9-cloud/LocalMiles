import type { Metadata } from "next";
import { WhatsAppDemo } from "@/components/whatsapp/WhatsAppDemo";

export const metadata: Metadata = { title: "WhatsApp passport bot", robots: { index: false } };

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-10 md:px-8 md:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-clay">For partners · preview</p>
      <h1 className="mt-2 font-display text-4xl md:text-5xl">Redeem passports on WhatsApp</h1>
      <p className="mt-3 max-w-2xl text-ink-soft">No login and no app to install. Send the guest’s code, pick the offer, and it’s done. This preview uses sample data and doesn’t send real messages.</p>
      <WhatsAppDemo />
    </div>
  );
}
