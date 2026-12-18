"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { nav } from "@/lib/site";
import { BrandMark } from "./BrandMark";
import { Icon } from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/Button";
import { AccountLink } from "./AccountLink";

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  // Slide the header away while scrolling (or swiping) down; bring it back on any scroll up.
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - lastY;
        if (y < 64) setHidden(false);
        else if (delta > 6) setHidden(true);
        else if (delta < -6) setHidden(false);
        lastY = y;
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => setHidden(false), [pathname]);

  const isHidden = hidden && !open;
  useEffect(() => {
    const root = document.documentElement;
    if (isHidden) root.setAttribute("data-header-hidden", "");
    else root.removeAttribute("data-header-hidden");
    return () => root.removeAttribute("data-header-hidden");
  }, [isHidden]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header
      onFocusCapture={() => setHidden(false)}
      className={`site-header sticky top-0 z-40 border-b border-ink/10 bg-paper transition-transform duration-300 ease-out ${
        isHidden ? "-translate-y-full" : "translate-y-0"
      }`}
    >
      {/* Solid background on purpose: a backdrop-filter here would trap the fixed mobile menu inside the header. */}
      <div className="container flex h-16 items-center justify-between gap-6">
        <BrandMark />

        <nav aria-label="Main" className="hidden items-center gap-1 xl:flex">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap rounded-full px-3 py-2 text-[15px] transition-colors 2xl:px-4 ${
                isActive(item.href) ? "bg-ink/5 font-semibold text-ink" : "text-ink-soft hover:text-ink"
              }`}
            >
              {item.href === "/passport" ? (
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="passport" className="h-4 w-4" />
                  {item.label}
                </span>
              ) : (
                item.label
              )}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 xl:flex">
          <AccountLink />
          <Link href="/hotels" className={buttonClass("primary", "sm")}>
            Book a stay
          </Link>
        </div>

        <button
          type="button"
          className="-mr-2 inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-ink/5 xl:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          <Icon name={open ? "close" : "menu"} className="h-6 w-6" />
        </button>
      </div>

      {/* Rendered into <body>: the header's slide transform would otherwise squash this fixed menu to zero height. */}
      {open && createPortal(
        <div id="mobile-menu" className="fixed inset-x-0 bottom-0 top-16 z-40 overflow-y-auto bg-paper xl:hidden">
          <nav aria-label="Mobile" className="container flex flex-col py-6">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between border-b border-ink/10 py-4 font-display text-2xl ${
                  isActive(item.href) ? "text-clay" : "text-ink"
                }`}
              >
                {item.label}
                <Icon name="arrowRight" className="h-5 w-5" />
              </Link>
            ))}
            <AccountLink variant="mobile" />
            <Link href="/hotels" className={buttonClass("primary", "lg", "mt-4")}>
              Book a stay
            </Link>
            <Link href="/signup/vendor" className="mt-6 text-center text-sm font-medium text-ink-muted underline-offset-4 hover:underline">
              Own a hotel or local business? Partner with us
            </Link>
          </nav>
        </div>,
        document.body,
      )}
    </header>
  );
}
