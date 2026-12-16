import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { postsNewestFirst } from "@/data/blog";
import { photo } from "@/data/photos";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "Blog: travel guides to Rishikesh and beyond",
  description: "Local guides to Rishikesh and beyond: things to do, rafting, where to stay and the best time to visit, from the LocalMiles team.",
  alternates: { canonical: "/blog" },
};

export default function BlogIndex() {
  const [lead, ...rest] = postsNewestFirst();
  return (
    <div className="container pt-12 md:pt-16">
      <header className="max-w-2xl">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-clay">LocalMiles blog</p>
        <h1 className="font-display text-4xl leading-tight md:text-5xl">Explore like a local</h1>
        <p className="mt-4 text-lg text-ink-soft">Honest, practical guides to the towns we work in, starting with Rishikesh.</p>
      </header>

      <Link href={`/blog/${lead.slug}`} className="group mt-10 grid overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white md:grid-cols-[1.2fr_1fr]">
        <div className="relative aspect-[16/10] md:aspect-auto">
          <Image src={photo(lead.photo, 1400)} alt={lead.photoAlt} fill sizes="(min-width: 768px) 55vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.02]" priority />
        </div>
        <div className="flex flex-col justify-center p-6 md:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">{lead.tags.join(" · ")}</p>
          <h2 className="mt-3 font-display text-3xl leading-tight group-hover:text-forest">{lead.title}</h2>
          <p className="mt-3 text-ink-soft">{lead.description}</p>
          <p className="mt-5 text-sm text-ink-muted">{formatDate(lead.updated ?? lead.published)}</p>
        </div>
      </Link>

      <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {rest.map((p) => (
          <li key={p.slug}>
            <Link href={`/blog/${p.slug}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-ink/10 bg-white">
              <div className="relative aspect-[16/10]">
                <Image src={photo(p.photo, 900)} alt={p.photoAlt} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
              </div>
              <div className="flex flex-1 flex-col p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">{p.tags.join(" · ")}</p>
                <h2 className="mt-2 font-display text-xl leading-snug group-hover:text-forest">{p.title}</h2>
                <p className="mt-2 line-clamp-3 text-sm text-ink-soft">{p.description}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
