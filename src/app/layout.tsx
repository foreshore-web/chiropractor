import type { Metadata } from "next";
import { Instrument_Sans } from "next/font/google";
import type { ReactNode } from "react";

import { SEARCH_ENGINES } from "@/lib/site";

import "./globals.css";

const sans = Instrument_Sans({ subsets: ["latin"], variable: "--sans" });

// Public pages set their own title from the editable content, in (site)/layout.tsx.
export const metadata: Metadata = {
  title: { default: "Movement Vault", template: "%s | Movement Vault" },
  robots: SEARCH_ENGINES ? undefined : { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-CA" className={sans.variable}>
      <body>{children}</body>
    </html>
  );
}
