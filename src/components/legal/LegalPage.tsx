import type { ReactNode } from "react";

export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "info.localmiles@gmail.com";
export const LEGAL_UPDATED = "17 December 2026";

export function LegalPage({ eyebrow, title, intro, children }: { eyebrow: string; title: string; intro: string; children: ReactNode }) {
  return (
    <div className="container max-w-3xl pb-20 pt-12 md:pt-16">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-clay">{eyebrow}</p>
      <h1 className="font-display text-4xl leading-tight md:text-5xl">{title}</h1>
      <p className="mt-4 text-lg text-ink-soft">{intro}</p>
      <p className="mt-2 text-sm text-ink-muted">Last updated {LEGAL_UPDATED}</p>
      <div className="mt-10 space-y-8 text-ink-soft [&_h2]:font-display [&_h2]:text-2xl [&_h2]:text-ink [&_li]:mt-1.5 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 [&_a]:text-forest [&_a]:underline">
        {children}
      </div>
    </div>
  );
}
