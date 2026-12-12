"use server";

import { z } from "zod";

import { newsletter_signups } from "@/db/schema";
import { getDb } from "@/lib/db";
import { getSite } from "@/lib/site-data";

/** Saves a newsletter sign-up. Nothing is sent yet. Says the same for a new and a known address. */
export async function signUp(rawEmail: string): Promise<boolean> {
  const email = z.email().max(200).toLowerCase().safeParse(rawEmail);
  if (!email.success || !(await getSite()).newsletter.show) return false;
  await getDb().insert(newsletter_signups).values({ email: email.data }).onConflictDoNothing();
  return true;
}
