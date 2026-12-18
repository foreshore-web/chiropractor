import type { Metadata } from "next";
import { Instrument_Sans } from "next/font/google";
import type { ReactNode } from "react";

import { SEARCH_ENGINES } from "@/lib/site";
import { getSite } from "@/lib/site-data";
import { defaults } from "@/lib/site-schema";

import "./globals.css";

const sans = Instrument_Sans({ subsets: ["latin"], variable: "--sans" });

// Admin and sign-in pages end their title with the site title set under Search and sharing.
// Public pages set their own title too, in (site)/layout.tsx.
export async function generateMetadata(): Promise<Metadata> {
  const siteName = await getSite().then(
    (site) => site.search.siteName,
    () => defaults.search.siteName,
  );
  return {
    title: { default: siteName, template: `%s | ${siteName}` },
    robots: SEARCH_ENGINES ? undefined : { index: false, follow: false },
  };
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-CA" className={sans.variable}>
      <body>{children}</body>
    </html>
  );
}
