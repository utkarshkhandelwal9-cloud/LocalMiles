import Link from "next/link";
import { site } from "@/lib/site";
import { Miles } from "./Miles";

type Tone = "dark" | "light";

/** Miles plus the name. `eye` should match the background on light-on-dark uses. */
export function BrandLockup({ tone = "dark", eye }: { tone?: Tone; eye?: string }) {
  const color = tone === "light" ? "#FFFFFF" : "#1C1A3A";
  return (
    <span className="miles-host inline-flex items-end gap-1 whitespace-nowrap" style={{ color }}>
      <Miles small body={color} eye={eye ?? (tone === "light" ? "#152923" : "#FFFFFF")} className="h-8 w-auto shrink-0" />
      <span className="font-brand text-2xl font-extrabold leading-[0.72] tracking-[-0.035em]">{site.name}</span>
    </span>
  );
}

/** The logo, linking home. */
export function BrandMark({ tone = "dark" }: { tone?: Tone }) {
  return (
    <Link href="/" aria-label={`${site.name} home`} className="inline-flex">
      <BrandLockup tone={tone} />
    </Link>
  );
}
