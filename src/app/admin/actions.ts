"use server";

import { createHash, randomBytes } from "node:crypto";

import { and, eq, gt, lt } from "drizzle-orm";
import { z } from "zod";

import { getUser } from "@/auth/server";
import { bookings, newsletter_signups, opening_hours, staff, staff_invites, time_blocks } from "@/db/schema";
import { areaKeys, type Areas, covers } from "@/lib/areas";
import { cancelBookingRow, createBooking } from "@/lib/bookings";
import { getDb } from "@/lib/db";
import { mailReady, sendTest } from "@/lib/mail";
import { isOverlap } from "@/lib/openings";
import { PRESET_REMINDER } from "@/lib/site";
import { getSite, publish } from "@/lib/site-data";
import { isSection, type SiteContent, siteSchema } from "@/lib/site-schema";
import { getStaff } from "@/lib/staff";
import { addDays, clinicInstant } from "@/lib/time";

import { areaOf, sections } from "./sections";

export type AdminResult =
  | { ok: true; id?: string; number?: string; txid?: string; version?: number; count?: number; link?: string }
  | {
      ok: false;
      reason: "SIGNED_OUT" | "INVALID" | "CHANGED" | "TAKEN";
      path?: (string | number)[];
      message?: string;
    };

const signedOut: AdminResult = { ok: false, reason: "SIGNED_OUT" };
const invalid = (error?: z.ZodError): AdminResult => ({
  ok: false,
  reason: "INVALID",
  path: error?.issues[0].path.map((part) => (typeof part === "number" ? part : String(part))),
  message: error?.issues[0].message,
});

// Website content

/** Saves one section. `base` is the version the form was loaded with. */
export async function saveSection(
  pageUserId: string,
  key: string,
  raw: unknown,
  base: number,
): Promise<AdminResult> {
  if (!isSection(key)) return invalid();
  const user = await getStaff(pageUserId, areaOf(key));
  if (!user) return signedOut;
  if (!z.number().int().min(0).safeParse(base).success) return invalid();
  const value = siteSchema.shape[key].safeParse(raw);
  if (!value.success) return invalid(value.error);

  const version = await publish(sections[key].title, user.email, async (current, read) => {
    // Refuse only when someone else changed this same section since the form was opened.
    const before = await read(base);
    if (JSON.stringify(before?.[key]) !== JSON.stringify(current[key])) return null;
    return { ...current, [key]: value.data };
  });
  return version ? { ok: true, version } : { ok: false, reason: "CHANGED" };
}

export async function setBookingOpen(pageUserId: string, rawOpen: boolean): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "booking");
  if (!user) return signedOut;
  const open = z.boolean().safeParse(rawOpen);
  if (!open.success) return invalid();
  const note = open.data ? "Online booking turned on" : "Online booking paused";
  await publish(note, user.email, (current) => ({
    ...current,
    booking: { ...current.booking, open: open.data },
  }));
  return { ok: true };
}

export async function removeSignup(pageUserId: string, email: string): Promise<AdminResult> {
  if (!(await getStaff(pageUserId, "newsletter"))) return signedOut;
  if (!z.string().safeParse(email).success) return invalid();
  await getDb().delete(newsletter_signups).where(eq(newsletter_signups.email, email));
  return { ok: true };
}

export async function restoreVersion(pageUserId: string, rawId: number): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "history");
  if (!user) return signedOut;
  const id = z.number().int().min(0).safeParse(rawId);
  if (!id.success) return invalid();
  const note = id.data === 0 ? "Restored the starting content" : `Restored version ${id.data}`;
  // Taking bookings is a switch for today, not content, so restoring never flips it.
  const version = await publish(note, user.email, async (current, read) => {
    const old = await read(id.data);
    return old && { ...old, booking: { ...old.booking, open: current.booking.open } };
  });
  return version ? { ok: true, version } : invalid();
}

// Bookings and time

const bookingInput = z.object({
  visit: z.string(),
  day: z.iso.date(),
  minutes: z.number().int().min(0).max(1439),
  name: z.string().trim().min(1).max(100),
  // Someone who books by phone may have no email.
  email: z.union([z.literal(""), z.email().max(200).toLowerCase()]),
  phone: z.string().trim().min(7).max(30),
  note: z.string().trim().max(1000),
  remind: z.boolean(),
});

/** Books for a patient. Staff may book outside opening hours and into blocked time. */
export async function addBooking(
  pageUserId: string,
  raw: z.input<typeof bookingInput>,
): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "calendar");
  if (!user) return signedOut;
  const input = bookingInput.safeParse(raw);
  if (!input.success) return invalid(input.error);
  const { visit, day, minutes, remind, ...person } = input.data;
  const service = (await getSite()).services.list.find((item) => item.id === visit);
  if (!service) return invalid();
  const start = clinicInstant(day, minutes);
  try {
    const row = await createBooking({
      ...person,
      reminders: remind && person.email ? [PRESET_REMINDER] : [],
      service,
      start,
      by: user.email,
    });
    return { ok: true, number: row.number };
  } catch (error) {
    if (isOverlap(error)) return { ok: false, reason: "TAKEN" };
    throw error;
  }
}

export async function cancelBooking(
  pageUserId: string,
  rawId: string,
  rawReason: string,
): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "bookings", "calendar");
  if (!user) return signedOut;
  const id = z.uuid().safeParse(rawId);
  const reason = z.string().trim().max(500).safeParse(rawReason);
  if (!id.success || !reason.success) return invalid();
  const outcome = await cancelBookingRow({ id: id.data }, { by: user.email, reason: reason.data });
  return { ok: true, txid: outcome.kind === "done" ? outcome.txid : undefined };
}

/** Emails a made-up confirmation to the person who asks, with the saved texts. */
export async function sendTestEmail(pageUserId: string): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "emails");
  if (!user) return signedOut;
  if (!mailReady()) return { ok: false, reason: "INVALID", message: "Email sending isn’t set up yet." };
  const site = await getSite();
  const [service] = site.services.list;
  const start = new Date(Date.now() + 3 * 86_400_000);
  try {
    await sendTest(site, user.email, {
      id: "test",
      number: "0000000000",
      name: "Test",
      visit: service.id,
      visit_name: service.name,
      starts_at: start,
      ends_at: new Date(start.getTime() + service.minutes * 60_000),
    });
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown problem";
    return { ok: false, reason: "INVALID", message: `The mail server said: ${message}`.slice(0, 300) };
  }
}

const minutesInput = z.number().int().min(0).max(1440);
const blockInput = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  /** Minutes after midnight, or null for whole days. */
  starts: minutesInput.nullable(),
  ends: minutesInput.nullable(),
  reason: z.string().trim().max(120),
});

/** Blocks online booking. Booked visits inside the block stay booked; `count` says how many. */
export async function addBlock(
  pageUserId: string,
  raw: z.input<typeof blockInput>,
): Promise<AdminResult> {
  if (!(await getStaff(pageUserId, "calendar"))) return signedOut;
  const input = blockInput.safeParse(raw);
  if (!input.success) return invalid(input.error);
  const { from, to, starts, ends, reason } = input.data;
  const starts_at = clinicInstant(from, starts ?? 0);
  const ends_at = ends === null ? clinicInstant(addDays(to, 1), 0) : clinicInstant(to, ends);
  if (ends_at <= starts_at) return invalid();
  const db = getDb();
  await db.insert(time_blocks).values({ starts_at, ends_at, reason });
  const count = await db.$count(
    bookings,
    and(
      eq(bookings.status, "booked"),
      lt(bookings.starts_at, ends_at),
      gt(bookings.ends_at, starts_at),
    ),
  );
  return { ok: true, count };
}

export async function removeBlock(pageUserId: string, rawId: string): Promise<AdminResult> {
  if (!(await getStaff(pageUserId, "calendar"))) return signedOut;
  const id = z.uuid().safeParse(rawId);
  if (!id.success) return invalid();
  await getDb().delete(time_blocks).where(eq(time_blocks.id, id.data));
  return { ok: true };
}

const hoursInput = z
  .array(
    z
      .object({ weekday: z.number().int().min(0).max(6), opens: minutesInput, closes: minutesInput })
      .refine((row) => row.closes > row.opens),
  )
  .max(7)
  .refine((rows) => new Set(rows.map((row) => row.weekday)).size === rows.length);

/** Replaces the whole week. Existing bookings keep their times. */
export async function saveHours(
  pageUserId: string,
  raw: z.input<typeof hoursInput>,
): Promise<AdminResult> {
  if (!(await getStaff(pageUserId, "hours"))) return signedOut;
  const rows = hoursInput.safeParse(raw);
  if (!rows.success) return invalid();
  await getDb().transaction(async (tx) => {
    await tx.delete(opening_hours);
    if (rows.data.length > 0) await tx.insert(opening_hours).values(rows.data);
  });
  return { ok: true };
}

// Admin access

const areasInput = z.array(z.enum(areaKeys)).min(1).max(areaKeys.length).nullable();
const INVITE_DAYS = 7;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Makes a one-time link. Access isn't granted by email address: anyone can sign up with an
 * address that isn't theirs, so the admin hands the link to the right person.
 */
export async function createInvite(pageUserId: string, rawAreas: Areas): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "access");
  if (!user) return signedOut;
  const areas = areasInput.safeParse(rawAreas);
  if (!areas.success || !covers(user.areas, areas.data)) return invalid();
  const token = randomBytes(32).toString("base64url");
  const db = getDb();
  await db.delete(staff_invites).where(lt(staff_invites.expires_at, new Date()));
  await db
    .insert(staff_invites)
    .values({
      token_hash: hash(token),
      areas: areas.data,
      expires_at: new Date(Date.now() + INVITE_DAYS * 86_400_000),
    });
  return { ok: true, link: `/auth/invite/${token}` };
}

/** The person's areas if `user` may manage them: not themselves, and nobody with more access. */
async function findManaged(user: { id: string; areas: Areas }, rawId: string) {
  const id = z.uuid().safeParse(rawId);
  // Nobody changes their own access, so a single admin can't lock everyone out.
  if (!id.success || id.data === user.id) return null;
  const [person] = await getDb().select().from(staff).where(eq(staff.user_id, id.data));
  return person && covers(user.areas, person.areas) ? person : null;
}

export async function updateStaff(
  pageUserId: string,
  rawId: string,
  rawAreas: Areas,
): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "access");
  if (!user) return signedOut;
  const areas = areasInput.safeParse(rawAreas);
  const person = await findManaged(user, rawId);
  if (!person || !areas.success || !covers(user.areas, areas.data)) return invalid();
  await getDb().update(staff).set({ areas: areas.data }).where(eq(staff.user_id, person.user_id));
  return { ok: true };
}

export async function removeStaff(pageUserId: string, rawId: string): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "access");
  if (!user) return signedOut;
  const person = await findManaged(user, rawId);
  if (!person) return invalid();
  await getDb().delete(staff).where(eq(staff.user_id, person.user_id));
  return { ok: true };
}

/** The only action here for people who aren't staff yet. */
export async function acceptInvite(pageUserId: string, rawToken: string): Promise<boolean> {
  const user = await getUser(pageUserId);
  const token = z.string().max(100).safeParse(rawToken);
  if (!user || !token.success) return false;
  return getDb().transaction(async (tx) => {
    // Deleting the row uses up the link, even when two people open it at once.
    const [used] = await tx
      .delete(staff_invites)
      .where(
        and(eq(staff_invites.token_hash, hash(token.data)), gt(staff_invites.expires_at, new Date())),
      )
      .returning();
    if (!used) return false;
    await tx.insert(staff).values({ user_id: user.id, areas: used.areas }).onConflictDoNothing();
    return true;
  });
}
