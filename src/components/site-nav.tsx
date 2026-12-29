"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { KeyboardEvent, MouseEvent } from "react";

const pages = [
  ["/services", "Services"],
  ["/team", "Team"],
  ["/payment", "Payment"],
  ["/contact", "Contact"],
] as const;

export function NavLinks() {
  const path = usePathname();
  return pages.map(([href, label]) => (
    <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
      {label}
    </Link>
  ));
}

/** The header stays mounted between pages, so the menu has to be closed after a choice. */
export function MobileMenu() {
  const close = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as Element).closest("a")) event.currentTarget.closest("details")!.open = false;
  };
  const escape = (event: KeyboardEvent<HTMLDetailsElement>) => {
    if (event.key !== "Escape") return;
    event.currentTarget.open = false;
    event.currentTarget.querySelector("summary")!.focus();
  };
  return (
    <details className="nav-small" onKeyDown={escape}>
      <summary>Menu</summary>
      <nav aria-label="Main" onClick={close}>
        <NavLinks />
        <Link href="/find-booking">Find my booking</Link>
      </nav>
    </details>
  );
}
