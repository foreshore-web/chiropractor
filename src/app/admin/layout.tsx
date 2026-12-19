import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { Logo } from "@/components/logo";
import { getSite } from "@/lib/site-data";
import { requireStaff } from "@/lib/staff";

import { AdminNav } from "./nav";
import { SignOut } from "./sign-out";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
// Per user and per request: schedules carry a sealed query, which must never be cached.
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireStaff();
  const { clinic } = await getSite();
  return (
    <div className="admin">
      <header className="admin-side">
        <Link href="/admin" className="brand" aria-label={`${clinic.shortName || clinic.name}, admin home`}>
          <Logo clinic={clinic} />
        </Link>
        <AdminNav areas={user.areas} />
        <div className="admin-account">
          <Link href="/" target="_blank">
            View website
          </Link>
          <span className="muted" title={user.email}>
            {user.email}
          </span>
          <SignOut />
        </div>
      </header>
      <main className="admin-main">{children}</main>
    </div>
  );
}
