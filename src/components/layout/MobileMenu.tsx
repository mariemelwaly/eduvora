"use client";

import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/cn";
import { ButtonLink } from "@/components/ui/Button";
import { LanguageSwitcher } from "./LanguageSwitcher";

export type NavItem = { href: string; label: string };

type MobileMenuProps = {
  items: NavItem[];
  cta: NavItem;
  login: NavItem;
  openLabel: string;
  closeLabel: string;
};

/** Small-screen navigation. Labels arrive already translated from the server Navbar. */
export function MobileMenu({ items, cta, login, openLabel, closeLabel }: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  // Close with Escape and lock page scroll while open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? closeLabel : openLabel}
        onClick={() => setOpen((v) => !v)}
        className="relative z-50 grid size-11 place-items-center rounded-full border border-forest/15 bg-cream transition-colors hover:bg-forest/[0.05]"
      >
        <span aria-hidden className="relative block h-3 w-5">
          <span
            className={cn(
              "absolute inset-x-0 top-0 h-0.5 rounded-full bg-forest transition-transform duration-300 ease-out-expo",
              open && "translate-y-[5px] rotate-45",
            )}
          />
          <span
            className={cn(
              "absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-forest transition-transform duration-300 ease-out-expo",
              open && "-translate-y-[5px] -rotate-45",
            )}
          />
        </span>
      </button>

      <div
        id={panelId}
        hidden={!open}
        className="fixed inset-x-0 top-0 z-40 min-h-dvh bg-cream px-5 pt-24 pb-10 sm:px-8"
      >
        <nav className="grid gap-1">
          {items.map((item, i) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              style={{ animationDelay: `${60 + i * 50}ms` }}
              className="animate-rise border-b border-line py-5 font-display text-3xl font-bold"
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="mt-10 grid gap-3">
          <ButtonLink href={cta.href} variant="primary" size="lg" arrow onClick={() => setOpen(false)}>
            {cta.label}
          </ButtonLink>
          <ButtonLink href={login.href} variant="outline" size="lg" onClick={() => setOpen(false)}>
            {login.label}
          </ButtonLink>
          <LanguageSwitcher className="mt-4 justify-self-start" />
        </div>
      </div>
    </div>
  );
}
