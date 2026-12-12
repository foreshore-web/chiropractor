"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { areaGroups, type Areas, can } from "@/lib/areas";

import { textSections } from "./sections";

export function AdminNav({ areas }: { areas: Areas }) {
  const path = usePathname();
  // Every page-text tab belongs to one menu item.
  const current = textSections.some((key) => path === `/admin/edit/${key}`) ? "/admin/edit/home" : path;
  // A booking or patient file belongs to its list. The overview only matches itself.
  const isCurrent = (href: string) =>
    current === href || (href !== "/admin" && current.startsWith(`${href}/`));
  const item = (href: string, label: string) => (
    <Link key={href} href={href} aria-current={isCurrent(href) ? "page" : undefined}>
      {label}
    </Link>
  );
  const list = areaGroups.map((group) => {
    const allowed = group.areas.filter((area) => can(areas, area.key));
    if (allowed.length === 0) return null;
    return (
      <div key={group.name}>
        <p className="muted">{group.name}</p>
        {group.name === "Clinic" && can(areas, "bookings") && item("/admin", "Overview")}
        {allowed.map((area) => item(area.href, area.label))}
      </div>
    );
  });
  return (
    <>
      <nav aria-label="Admin" className="admin-nav wide">
        {list}
      </nav>
      {/* Keyed by page, so the menu closes after moving. */}
      <details key={path} className="admin-menu">
        <summary>Menu</summary>
        <nav aria-label="Admin" className="admin-nav">
          {list}
        </nav>
      </details>
    </>
  );
}
