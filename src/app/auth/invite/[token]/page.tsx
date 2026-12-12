import type { Metadata } from "next";
import Link from "next/link";

import { getUser } from "@/auth/server";

import { Accept } from "./accept";

// The link is a secret, so it must not travel on in the Referer header.
export const metadata: Metadata = {
  title: "Admin invite",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await getUser();
  return (
    <main className="sign-in">
      <h1>You are invited to the clinic admin</h1>
      {user ? (
        <>
          <p>You are signed in as {user.email}. Accepting gives this account admin access.</p>
          {/* Accepting takes a click, so link previews can't use up the invite. */}
          <Accept userId={user.id} token={token} />
        </>
      ) : (
        <>
          <p>Sign in or create an account first. You come back here afterwards.</p>
          <Link href={`/auth/sign-in?invite=${encodeURIComponent(token)}`} className="button">
            Continue
          </Link>
        </>
      )}
    </main>
  );
}
