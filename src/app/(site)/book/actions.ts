"use server";

import { and, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";

import { bookings } from "@/db/schema";
import { cancelBookingRow, createBooking, moveBooking } from "@/lib/bookings";
import { getDb } from "@/lib/db";
import { findService, isOpening, isOverlap } from "@/lib/openings";
import { changeReasons, readNumber, reminderChoices } from "@/lib/site";
import { getSite } from "@/lib/site-data";

/** Each booking sends email, so one address can't be booked for over and over. */
const MAX_PER_DAY = 10;

const bookInput = z.object({
  visit: z.string(),
  start: z.iso.datetime(),
  name: z.string().trim().min(1).max(100),
  email: z.email().max(200).toLowerCase(),
  phone: z
    .string()
    .trim()
    .max(30)
    .refine((value) => value.replace(/\D/g, "").length >= 10),
  note: z.string().trim().max(1000),
  reminders: z
    .array(z.literal(reminderChoices.map(([hours]) => hours)))
    .max(reminderChoices.length)
    .refine((hours) => new Set(hours).size === hours.length),
});
const reasonInput = z
  .object({ choice: z.enum(changeReasons), details: z.string().trim().max(500) })
  .transform(({ choice, details }) => [choice, details].filter(Boolean).join(": "));

export type BookResult =
  | { kind: "booked"; token: string }
  | { kind: "taken" }
  | { kind: "paused" }
  | { kind: "limit" }
  | { kind: "invalid" };

export async function bookVisit(raw: z.input<typeof bookInput>): Promise<BookResult> {
  const input = bookInput.safeParse(raw);
  const visit = input.success ? await findService(input.data.visit) : undefined;
  if (!input.success || !visit) return { kind: "invalid" };
  const { visit: _, start: startText, ...person } = input.data;
  const start = new Date(startText);

  const { booking } = await getSite();
  if (!booking.open) return { kind: "paused" };

  const db = getDb();
  const mine = eq(bookings.email, person.email);
  const [upcoming, lately] = await Promise.all([
    db.$count(bookings, and(mine, eq(bookings.status, "booked"), gt(bookings.starts_at, new Date()))),
    db.$count(bookings, and(mine, sql`${bookings.created_at} > now() - interval '1 day'`)),
  ]);
  if (upcoming >= booking.maxUpcoming || lately >= MAX_PER_DAY) return { kind: "limit" };
  if (!(await isOpening(visit, start))) return { kind: "taken" };

  try {
    const row = await createBooking({ ...person, service: visit, start, by: "patient" });
    return { kind: "booked", token: row.manage_token };
  } catch (error) {
    // Someone else took the time between the check and the insert.
    if (isOverlap(error)) return { kind: "taken" };
    throw error;
  }
}

/** The latest start that is still too soon to change online. */
const changeLimit = (changeHours: number) => new Date(Date.now() + changeHours * 3_600_000);

const changeInput = z.object({
  token: z.uuid(),
  visit: z.string(),
  start: z.iso.datetime(),
  reason: reasonInput,
});

export type ChangeResult = { kind: "changed" | "same" | "taken" | "paused" | "late" | "invalid" };

/** Moves a booked visit to another time or type, from the patient's secret link. */
export async function changeVisit(raw: z.input<typeof changeInput>): Promise<ChangeResult> {
  const input = changeInput.safeParse(raw);
  const service = input.success ? await findService(input.data.visit) : undefined;
  if (!input.success || !service) return { kind: "invalid" };
  const { token, reason } = input.data;
  const start = new Date(input.data.start);

  const { booking: rules } = await getSite();
  if (!rules.open) return { kind: "paused" };
  if (!(await isOpening(service, start, token))) return { kind: "taken" };
  try {
    const { kind } = await moveBooking(
      { token },
      { service, start, by: "patient", reason, notBefore: changeLimit(rules.changeHours) },
    );
    return { kind: kind === "done" ? "changed" : kind === "gone" ? "invalid" : kind };
  } catch (error) {
    if (isOverlap(error)) return { kind: "taken" };
    throw error;
  }
}

/**
 * Finds a booking by the email it was made with and its number. Returns the secret token of its
 * page, or null without saying which of the two was wrong.
 */
export async function findBooking(rawEmail: string, rawNumber: string): Promise<string | null> {
  const input = z
    .object({ email: z.email().max(200).toLowerCase(), number: z.string().max(30) })
    .safeParse({ email: rawEmail, number: rawNumber });
  if (!input.success) return null;
  const [row] = await getDb()
    .select({ token: bookings.manage_token })
    .from(bookings)
    .where(and(eq(bookings.email, input.data.email), eq(bookings.number, readNumber(input.data.number))));
  return row?.token ?? null;
}

/** Cancels from the patient's secret link, until the clinic's limit before the visit. */
export async function cancelVisit(rawToken: string, rawReason: z.input<typeof reasonInput>): Promise<void> {
  const token = z.uuid().safeParse(rawToken);
  const reason = reasonInput.safeParse(rawReason);
  if (!token.success || !reason.success) return;
  const { booking: rules } = await getSite();
  await cancelBookingRow(
    { token: token.data },
    { by: "patient", reason: reason.data, notBefore: changeLimit(rules.changeHours) },
  );
}
