import "server-only";

import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { z } from "zod";

import { bookings } from "@/db/schema";
import { getDb } from "@/lib/db";

/** The booking behind a patient's secret address, or a 404. */
export async function loadBooking(rawToken: string) {
  const token = z.uuid().safeParse(rawToken);
  if (!token.success) notFound();
  const { id, created_at, number, visit, visit_name, starts_at, ends_at, status, name, email, reminders } = bookings;
  const [booking] = await getDb()
    .select({ id, created_at, number, visit, visit_name, starts_at, ends_at, status, name, email, reminders })
    .from(bookings)
    .where(eq(bookings.manage_token, token.data));
  if (!booking) notFound();
  return { ...booking, token: token.data };
}
