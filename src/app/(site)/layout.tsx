import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSite } from "@/lib/site-data";

// The content is editable and openings change by the minute, so every page renders per request.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { search } = await getSite();
  return {
    title: { default: search.title, template: `%s | ${search.siteName}` },
    description: search.description,
  };
}

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const site = await getSite();
  return (
    <>
      <a href="#content" className="skip-link">
        Skip to content
      </a>
      <SiteHeader site={site} />
      <main id="content" tabIndex={-1}>{children}</main>
      <SiteFooter site={site} />
    </>
  );
}
