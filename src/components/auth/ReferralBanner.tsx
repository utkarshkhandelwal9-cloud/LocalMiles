"use client";

import { useEffect, useState } from "react";
import { useAppState } from "@/lib/store";
import { findByReferralCode, pendingReferral, rememberReferral, TRAVELLER_REWARD, VENDOR_REWARD_DAYS } from "@/lib/referrals";
import { Icon } from "@/components/ui/Icon";

/** Picks up ?ref= from an invite link, remembers it for the signup, and says who invited you. */
export function ReferralBanner({ role }: { role: "customer" | "vendor" }) {
  const s = useAppState();
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("ref");
    if (fromUrl) rememberReferral(fromUrl);
    setCode(pendingReferral());
  }, []);

  const inviter = s && code ? findByReferralCode(s, code) : undefined;
  if (!inviter || inviter.role !== role) return null;
  const name = inviter.role === "vendor" ? (s!.stays[inviter.id]?.property.name ?? s!.businesses[inviter.id]?.profile.name ?? inviter.name) : inviter.name.split(" ")[0];

  return (
    <p className="mb-6 flex items-start gap-3 rounded-2xl bg-clay-soft px-4 py-3 text-sm text-ink-soft">
      <Icon name="gift" className="mt-0.5 h-5 w-5 shrink-0 text-clay" />
      {role === "customer" ? (
        <span><strong className="text-ink">{name} invited you.</strong> Sign up and you’ll both get ₹{TRAVELLER_REWARD} travel credit after your first stay.</span>
      ) : (
        <span><strong className="text-ink">{name} invited you to join.</strong> Listing is free, with zero commission. {name} earns a {VENDOR_REWARD_DAYS}-day featured boost when you go live.</span>
      )}
    </p>
  );
}
