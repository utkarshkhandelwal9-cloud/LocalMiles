"use client";

import type { DbCatalogue } from "@/lib/catalogue";
import { registerCatalogue } from "@/lib/queries";

/** Makes approved database listings known to browser-side lookups (passports, bookings). Rendered before the page. */
export function CatalogueRegistry({ data }: { data: DbCatalogue }) {
  registerCatalogue(data);
  return null;
}
