import type { Metadata } from "next";

import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

type Props = { searchParams: Promise<{ invite?: string | string[] }> };

export default async function SignInPage({ searchParams }: Props) {
  const { invite } = await searchParams;
  // Only invite links send people back to another page, so nothing else is accepted here.
  const token = typeof invite === "string" && /^[\w-]{1,100}$/.test(invite) ? invite : null;
  return (
    <main className="sign-in">
      <SignInForm next={token ? `/auth/invite/${token}` : "/admin"} />
    </main>
  );
}
