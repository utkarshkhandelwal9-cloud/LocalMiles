import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPost, posts, type Block } from "@/data/blog";
import { photo } from "@/data/photos";
import { formatDate } from "@/lib/format";
import { absolute } from "@/lib/seo";
import { site } from "@/lib/site";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => posts.map((p) => ({ slug: p.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getPost((await params).slug);
  if (!p) return {};
  return {
    title: p.title,
    description: p.description,
    alternates: { canonical: `/blog/${p.slug}` },
    openGraph: {
      type: "article",
      title: p.title,
      description: p.description,
      url: `/blog/${p.slug}`,
      publishedTime: p.published,
      modifiedTime: p.updated ?? p.published,
      images: [{ url: photo(p.photo, 1200), alt: p.photoAlt }],
    },
    twitter: { card: "summary_large_image", title: p.title, description: p.description, images: [photo(p.photo, 1200)] },
  };
}

function Section({ block }: { block: Block }) {
  switch (block.type) {
    case "h2":
      return <h2 className="mt-10 font-display text-2xl leading-snug md:text-3xl">{block.text}</h2>;
    case "p":
      return <p className="mt-4 text-[17px] leading-relaxed text-ink-soft">{block.text}</p>;
    case "list":
      return (
        <ul className="mt-4 space-y-3 text-[17px] leading-relaxed text-ink-soft">
          {block.items.map((item) => (
            <li key={item} className="flex gap-3">
              <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-clay" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      );
    case "tip":
      return (
        <p className="mt-6 flex gap-3 rounded-2xl bg-forest/10 p-5 text-[15px] text-ink">
          <Icon name="passport" className="mt-0.5 h-5 w-5 shrink-0 text-forest" />
          <span>{block.text}</span>
        </p>
      );
    case "cta":
      return (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-medium">{block.text}</p>
          <ButtonLink href={block.href} size="sm">{block.label}</ButtonLink>
        </div>
      );
  }
}

export default async function PostPage({ params }: Props) {
  const p = getPost((await params).slug);
  if (!p) notFound();
  const related = posts.filter((x) => x.slug !== p.slug && (!p.destinationSlug || x.destinationSlug === p.destinationSlug)).slice(0, 3);
  // Structured data so search engines show the article with its date, image and publisher.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: p.title,
    description: p.description,
    image: [photo(p.photo, 1200)],
    datePublished: p.published,
    dateModified: p.updated ?? p.published,
    author: { "@type": "Organization", name: site.name, url: absolute("/") },
    publisher: { "@type": "Organization", name: site.name, logo: { "@type": "ImageObject", url: absolute("/pwa-icon/512") } },
    mainEntityOfPage: absolute(`/blog/${p.slug}`),
  };

  return (
    <article className="container pt-8 md:pt-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="mx-auto max-w-3xl">
        <Breadcrumbs items={[{ href: "/blog", label: "Travel guides" }, { label: p.tags[0] }]} />
        <h1 className="mt-6 font-display text-4xl leading-tight md:text-5xl">{p.title}</h1>
        <p className="mt-4 text-lg text-ink-soft">{p.description}</p>
        <p className="mt-4 text-sm text-ink-muted">
          By the {site.name} team · <time dateTime={p.updated ?? p.published}>{p.updated ? `Updated ${formatDate(p.updated)}` : formatDate(p.published)}</time>
        </p>
      </div>
      <div className="relative mx-auto mt-8 aspect-[16/9] max-w-5xl overflow-hidden rounded-[1.5rem]">
        <Image src={photo(p.photo, 2000)} alt={p.photoAlt} fill sizes="(min-width: 1024px) 1024px, 100vw" className="object-cover" priority />
      </div>
      <div className="mx-auto max-w-3xl pb-4">
        {p.body.map((b, i) => (
          <Section key={i} block={b} />
        ))}
      </div>

      {related.length > 0 && (
        <aside className="mx-auto mt-16 max-w-5xl border-t border-ink/10 pt-10" aria-labelledby="more-guides">
          <h2 id="more-guides" className="font-display text-2xl">More guides</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-3">
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={`/blog/${r.slug}`} className="group block">
                  <div className="relative aspect-[16/10] overflow-hidden rounded-xl">
                    <Image src={photo(r.photo, 700)} alt={r.photoAlt} fill sizes="(min-width: 640px) 33vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                  </div>
                  <p className="mt-3 font-medium leading-snug group-hover:text-forest">{r.title}</p>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </article>
  );
}
