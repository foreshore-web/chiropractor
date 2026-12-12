import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { SignOut } from "@/app/admin/sign-out";
import { getUser } from "@/auth/server";

export const metadata: Metadata = { title: "No access" };
export const dynamic = "force-dynamic";

export default async function NoAccess() {
  const user = await getUser();
  if (!user) redirect("/auth/sign-in");
  return (
    <main className="sign-in">
      <h1>This account has no admin access</h1>
      <p>
        You are signed in as {user.email}. Ask an admin of the clinic for an invite link, then open it here.
      </p>
      <div className="actions">
        <SignOut />
        <Link href="/">Back to the website</Link>
      </div>
    </main>
  );
}
