"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";

/** Referral code + link with copy and WhatsApp share. */
export function ReferShare({ code, path, message }: { code: string; path: string; message: string }) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  useEffect(() => setOrigin(window.location.origin), []);
  const link = `${origin}${path}`;
  const copy = async (what: "code" | "link") => {
    try {
      await navigator.clipboard.writeText(what === "code" ? code : link);
      setCopied(what);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-xl border-2 border-dashed border-clay/50 bg-clay-soft/60 px-4 py-2 font-mono text-2xl font-bold tracking-[0.15em]">{code}</span>
        <button type="button" onClick={() => copy("code")} className="inline-flex items-center gap-1.5 rounded-full border border-ink/20 px-4 py-2 text-sm font-semibold">
          <Icon name={copied === "code" ? "check" : "copy"} className="h-4 w-4" /> {copied === "code" ? "Copied" : "Copy code"}
        </button>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input readOnly value={link} className="field flex-1 text-sm text-ink-soft" aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} />
        <button type="button" onClick={() => copy("link")} className="rounded-full border border-forest px-4 py-2 text-sm font-semibold text-forest">{copied === "link" ? "Link copied" : "Copy link"}</button>
        <a href={`https://wa.me/?text=${encodeURIComponent(`${message} ${link}`)}`} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[#1f7a4d] px-4 py-2 text-center text-sm font-semibold text-white">Share on WhatsApp</a>
      </div>
    </div>
  );
}
