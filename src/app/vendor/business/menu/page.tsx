"use client";

import { useState } from "react";
import { updateBusiness, useBusiness } from "@/components/vendor/business/useBusiness";
import { PageHeader, Panel } from "@/components/vendor/VendorShell";
import { Field, TextInput } from "@/components/auth/Field";
import { Photo } from "@/components/ui/Photo";
import { Icon } from "@/components/ui/Icon";
import { newId } from "@/lib/store";
import { formatPrice } from "@/lib/format";
import { photo } from "@/data/photos";
import type { MenuItem, MenuSection } from "@/lib/types";
import { VegMark } from "@/components/offers/VegMark";

/** Photos vendors can pick in the prototype (stands in for uploads). */
const library = ["cafeInterior", "terraceRestaurant", "coffeeCups", "latte", "restaurantInterior", "restaurant", "dinner", "pizza", "donuts", "strawberryDessert", "dessertJar", "cupcakes", "rafting", "tentView", "alley", "forestLake"] as const;

export default function MenuAndPhotos() {
  const { account, data } = useBusiness();
  const p = data.profile;
  const menu = p.menu ?? [];
  const gallery = p.gallery ?? [];
  const [ambience, setAmbience] = useState(p.ambience ?? "");
  const [cost, setCost] = useState(p.costForTwo ? String(p.costForTwo) : "");
  const [saved, setSaved] = useState(false);
  const [newSection, setNewSection] = useState("");
  const isFood = p.type === "Café" || p.type === "Restaurant";

  const setMenu = (fn: (m: MenuSection[]) => void) =>
    updateBusiness(account.id, (d) => {
      d.profile.menu ??= [];
      fn(d.profile.menu);
    });

  const togglePhoto = (url: string) =>
    updateBusiness(account.id, (d) => {
      const g = (d.profile.gallery ??= []);
      d.profile.gallery = g.includes(url) ? g.filter((x) => x !== url) : g.length >= 8 ? g : [...g, url];
    });

  return (
    <div className="space-y-6">
      <PageHeader
        title={isFood ? "Menu & photos" : "Photos & what to expect"}
        description="Shown on your partner page, so travellers can see the place and what you serve before they walk in."
        actions={p.partnerSlug ? <a href={`/offers/${p.partnerSlug}`} target="_blank" className="rounded-full border border-ink/20 px-4 py-2 text-sm font-semibold">Preview public page</a> : undefined}
      />

      <Panel title="Look & feel">
        <form
          className="grid gap-4 p-5 md:grid-cols-[1fr_200px]"
          onSubmit={(e) => {
            e.preventDefault();
            updateBusiness(account.id, (d) => {
              d.profile.ambience = ambience.trim() || undefined;
              d.profile.costForTwo = Number(cost) || undefined;
            });
            setSaved(true);
          }}
        >
          <Field label="Ambience" hint="Seating, views, music, the kind of crowd. Two or three sentences.">
            <textarea rows={4} className="field h-auto py-3" value={ambience} onChange={(e) => (setAmbience(e.target.value), setSaved(false))} placeholder="Floor seating on a terrace overlooking the Ganga…" />
          </Field>
          <div className="space-y-4">
            {isFood && (
              <Field label="Cost for two (₹)">
                <TextInput inputMode="numeric" value={cost} onChange={(e) => (setCost(e.target.value.replace(/[^0-9]/g, "").slice(0, 5)), setSaved(false))} placeholder="700" />
              </Field>
            )}
            <button type="submit" className="w-full rounded-full bg-forest px-5 py-2.5 font-semibold text-paper">Save</button>
            {saved && <p className="text-sm text-forest" role="status">Saved.</p>}
          </div>
        </form>
      </Panel>

      <Panel title={`Photos (${gallery.length}/8)`}>
        <p className="px-5 pt-4 text-sm text-ink-muted">Pick up to 8. The first one is the cover. In the live app you’ll upload your own photos here.</p>
        <ul className="grid grid-cols-3 gap-3 p-5 sm:grid-cols-4 lg:grid-cols-8">
          {library.map((key) => {
            const url = photo(key);
            const idx = gallery.indexOf(url);
            return (
              <li key={key}>
                <button type="button" onClick={() => togglePhoto(url)} aria-pressed={idx >= 0} className={`relative block aspect-square w-full overflow-hidden rounded-xl ring-offset-2 ${idx >= 0 ? "ring-2 ring-forest" : "opacity-80 hover:opacity-100"}`}>
                  <Photo src={url} alt="" sizes="120px" />
                  {idx >= 0 && <span className="absolute left-1.5 top-1.5 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-forest px-1.5 text-xs font-semibold text-paper">{idx === 0 ? "Cover" : idx + 1}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </Panel>

      {isFood && (
        <Panel title="Menu">
          <div className="space-y-6 p-5">
            {menu.length === 0 && <p className="text-sm text-ink-muted">No menu yet. Start with a section like “Coffee & tea” or “Breakfast”.</p>}
            {menu.map((section) => (
              <SectionEditor key={section.id} section={section} setMenu={setMenu} />
            ))}
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newSection.trim()) return;
                setMenu((m) => void m.push({ id: newId("sec"), name: newSection.trim(), items: [] }));
                setNewSection("");
              }}
            >
              <TextInput value={newSection} onChange={(e) => setNewSection(e.target.value)} placeholder="New section, e.g. Desserts" className="flex-1" />
              <button type="submit" className="inline-flex items-center gap-1.5 rounded-full border border-forest px-4 font-semibold text-forest"><Icon name="plus" className="h-4 w-4" /> Add section</button>
            </form>
          </div>
        </Panel>
      )}
    </div>
  );
}

function SectionEditor({ section, setMenu }: { section: MenuSection; setMenu: (fn: (m: MenuSection[]) => void) => void }) {
  const blank = { name: "", price: "", description: "", veg: true, popular: false };
  const [item, setItem] = useState(blank);
  const edit = (fn: (s: MenuSection) => void) => setMenu((m) => {
    const s = m.find((x) => x.id === section.id);
    if (s) fn(s);
  });

  return (
    <div className="rounded-xl border border-ink/10">
      <div className="flex items-center justify-between border-b border-ink/10 px-4 py-2.5">
        <h3 className="font-semibold">{section.name}</h3>
        <button type="button" onClick={() => window.confirm(`Delete the “${section.name}” section and its items?`) && setMenu((m) => m.splice(m.findIndex((x) => x.id === section.id), 1))} className="text-ink-muted hover:text-clay" aria-label={`Delete ${section.name}`}>
          <Icon name="trash" className="h-4 w-4" />
        </button>
      </div>
      <ul className="divide-y divide-ink/10">
        {section.items.map((it) => (
          <li key={it.id} className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm">
            <div className="min-w-0">
              <p className="font-medium">
                <VegMark veg={it.veg} /> {it.name} {it.popular && <span className="ml-1 rounded-full bg-clay-soft px-2 py-0.5 text-[11px] font-semibold text-clay">Popular</span>}
              </p>
              {it.description && <p className="text-ink-muted">{it.description}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className="tabular-nums">{formatPrice(it.price)}</span>
              <button type="button" onClick={() => edit((s) => void (s.items = s.items.filter((x) => x.id !== it.id)))} className="text-ink-muted hover:text-clay" aria-label={`Remove ${it.name}`}>
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <form
        className="grid gap-2 border-t border-ink/10 p-3 sm:grid-cols-[1.4fr_90px_1.6fr_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          const price = Number(item.price);
          if (!item.name.trim() || !price) return;
          const next: MenuItem = { id: newId("item"), name: item.name.trim(), price, description: item.description.trim() || undefined, veg: item.veg, popular: item.popular || undefined };
          edit((s) => void s.items.push(next));
          setItem(blank);
        }}
      >
        <TextInput value={item.name} onChange={(e) => setItem({ ...item, name: e.target.value })} placeholder="Item name" aria-label="Item name" />
        <TextInput value={item.price} onChange={(e) => setItem({ ...item, price: e.target.value.replace(/[^0-9]/g, "").slice(0, 5) })} placeholder="₹ Price" inputMode="numeric" aria-label="Price" />
        <TextInput value={item.description} onChange={(e) => setItem({ ...item, description: e.target.value })} placeholder="Short description (optional)" aria-label="Description" />
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-sm"><input type="checkbox" checked={item.veg} onChange={(e) => setItem({ ...item, veg: e.target.checked })} /> Veg</label>
          <label className="inline-flex items-center gap-1.5 text-sm"><input type="checkbox" checked={item.popular} onChange={(e) => setItem({ ...item, popular: e.target.checked })} /> Popular</label>
          <button type="submit" className="rounded-full bg-forest px-4 py-2 text-sm font-semibold text-paper">Add</button>
        </div>
      </form>
    </div>
  );
}
