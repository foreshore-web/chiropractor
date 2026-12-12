import Link from "next/link";

import { activeAnnouncements } from "@/lib/site";
import type { SiteContent } from "@/lib/site-schema";
import { clinicDay } from "@/lib/time";

import { Logo } from "./logo";

const links = (
  <>
    <Link href="/services">Services</Link>
    <Link href="/team">Team</Link>
    <Link href="/payment">Payment</Link>
    <Link href="/contact">Contact</Link>
  </>
);

export function SiteHeader({ site }: { site: SiteContent }) {
  const { announcement, bookPage, clinic } = site;
  return (
    <>
      {activeAnnouncements(announcement.list, clinicDay(new Date())).map((item) => (
        <p key={item.id} className="announcement">
          {item.text}
        </p>
      ))}
      <header className="site-header">
        <Link href="/" className="brand" aria-label={`${clinic.name}, home`}>
          <Logo clinic={clinic} />
        </Link>
        <nav aria-label="Main" className="nav-wide">
          {links}
        </nav>
        <Link href="/find-booking" className="button secondary small find-link">
          Find my booking
        </Link>
        <Link href="/book" className="button small">
          {bookPage.buttonLabel}
        </Link>
        <details className="nav-small">
          <summary>Menu</summary>
          <nav aria-label="Main">
            {links}
            <Link href="/find-booking">Find my booking</Link>
          </nav>
        </details>
      </header>
    </>
  );
}
