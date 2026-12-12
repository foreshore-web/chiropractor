import "server-only";

import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { after } from "next/server";

import { booking_events, bookings, emails, patient_log, patients } from "@/db/schema";

import { getDb } from "./db";
import { sendDue } from "./mail";
import type { Service } from "./site";
import { getSite } from "./site-data";

// Every change to a booking goes through here, so its history, patient file and emails always
// match: all of them are saved together or not at all.

export type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];
type Booking = typeof bookings.$inferSelect;
type Event = typeof booking_events.$inferSelect;

const endOf = (start: Date, service: Pick<Service, "minutes">) =>
  new Date(start.getTime() + service.minutes * 60_000);

/** The file of the person who books, or a new one. Family members may share an email, so names count. */
async function findFile(tx: Tx, person: Pick<Booking, "name" | "email" | "phone">): Promise<string> {
  // One at a time, so two quick bookings can't open two files for the same person.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('patients'))`);
  const digits = person.phone.replace(/\D/g, "");
  const [found] = await tx
    .select()
    .from(patients)
    .where(
      and(
        sql`lower(${patients.name}) = lower(${person.name})`,
        person.email
          ? eq(patients.email, person.email)
          : sql`regexp_replace(${patients.phone}, '\\D', '', 'g') = ${digits}`,
      ),
    )
    .orderBy(asc(patients.archived), asc(patients.file_number))
    .limit(1);
  if (found?.merged_into) return found.merged_into;
  if (found) {
    if (found.archived) {
      await tx.update(patients).set({ archived: false }).where(eq(patients.id, found.id));
      await tx
        .insert(patient_log)
        .values({ patient_id: found.id, action: "Taken out of the archive by a new booking", by: "" });
    }
    return found.id;
  }
  const { name, email, phone } = person;
  const [created] = await tx.insert(patients).values({ name, email, phone }).returning({ id: patients.id });
  await tx.insert(patient_log).values({ patient_id: created.id, action: "File opened by a booking", by: "" });
  return created.id;
}

/** Adds the event to the history and puts its emails in line. */
async function record(
  tx: Tx,
  booking: Booking,
  event: Pick<Event, "kind" | "by" | "reason"> & Partial<Pick<Event, "old_visit_name" | "old_starts_at">>,
  alertsTo: string,
) {
  const [{ id }] = await tx
    .insert(booking_events)
    .values({
      ...event,
      booking_id: booking.id,
      visit_name: booking.visit_name,
      starts_at: booking.starts_at,
    })
    .returning({ id: booking_events.id });

  const rows: (typeof emails.$inferInsert)[] = [];
  const base = { booking_id: booking.id };
  if (booking.email) rows.push({ ...base, event_id: id, kind: event.kind, recipient: booking.email });
  if (alertsTo && event.by === "patient")
    rows.push({ ...base, event_id: id, kind: "alert", recipient: alertsTo });

  // Reminders follow the visit: drop the waiting ones and plan them again from the new time.
  await tx
    .delete(emails)
    .where(and(eq(emails.booking_id, booking.id), eq(emails.kind, "reminder"), isNull(emails.sent_at)));
  if (booking.email && event.kind !== "cancelled")
    for (const hours of booking.reminders) {
      const send_after = new Date(booking.starts_at.getTime() - hours * 3_600_000);
      if (send_after > new Date()) rows.push({ ...base, kind: "reminder", recipient: booking.email, send_after });
    }
  if (rows.length > 0) await tx.insert(emails).values(rows);
}

// Read before a transaction starts: inside one it would need a second connection from the pool.
const getAlertsTo = async () => (await getSite()).emails.alertsTo;

/** Sends after the response, so nobody waits for the mail server. The hourly function retries. */
const sendSoon = (bookingId: string) =>
  after(() =>
    sendDue(getDb(), { bookingId }).catch((error) => console.warn("[mail] failed", error)),
  );

type NewBooking = Pick<Booking, "name" | "email" | "phone" | "note" | "reminders"> & {
  service: Service;
  start: Date;
  by: string;
};

/** Throws when the time overlaps another booking. See isOverlap in openings.ts. */
export async function createBooking({ service, start, by, ...person }: NewBooking): Promise<Booking> {
  const alertsTo = await getAlertsTo();
  const booking = await getDb().transaction(async (tx) => {
    const [row] = await tx
      .insert(bookings)
      .values({
        ...person,
        patient_id: await findFile(tx, person),
        visit: service.id,
        visit_name: service.name,
        starts_at: start,
        ends_at: endOf(start, service),
      })
      .returning();
    await record(tx, row, { kind: "booked", by, reason: "" }, alertsTo);
    return row;
  });
  sendSoon(booking.id);
  return booking;
}

type Where = { id: string } | { token: string };
const match = (where: Where) =>
  and(
    "id" in where ? eq(bookings.id, where.id) : eq(bookings.manage_token, where.token),
    eq(bookings.status, "booked"),
  );

type Outcome = { kind: "done"; txid: string } | { kind: "gone" | "late" | "same" };
type Details = {
  by: string;
  reason: string;
  /** Refuses visits that start sooner than this. */
  notBefore?: Date;
};

/** Moves a booked visit. Throws when the new time overlaps another booking. */
export async function moveBooking(
  where: Where,
  { service, start, by, reason, notBefore }: Details & { service: Service; start: Date },
): Promise<Outcome> {
  const alertsTo = await getAlertsTo();
  let id = "";
  const outcome = await getDb().transaction(async (tx): Promise<Outcome> => {
    const [old] = await tx.select().from(bookings).where(match(where)).for("update");
    if (!old) return { kind: "gone" };
    if (notBefore && old.starts_at <= notBefore) return { kind: "late" };
    if (+old.starts_at === +start && old.visit === service.id) return { kind: "same" };
    const [{ txid, row }] = await tx
      .update(bookings)
      .set({
        visit: service.id,
        visit_name: service.name,
        starts_at: start,
        ends_at: endOf(start, service),
      })
      .where(eq(bookings.id, old.id))
      .returning({ txid: sql<string>`pg_current_xact_id()::text`, row: bookings });
    await record(
      tx,
      row,
      { kind: "changed", by, reason, old_visit_name: old.visit_name, old_starts_at: old.starts_at },
      alertsTo,
    );
    id = old.id;
    return { kind: "done", txid };
  });
  if (outcome.kind === "done") sendSoon(id);
  return outcome;
}

export async function cancelBookingRow(where: Where, { by, reason, notBefore }: Details): Promise<Outcome> {
  const alertsTo = await getAlertsTo();
  let id = "";
  const outcome = await getDb().transaction(async (tx): Promise<Outcome> => {
    const [old] = await tx.select().from(bookings).where(match(where)).for("update");
    if (!old) return { kind: "gone" };
    if (notBefore && old.starts_at <= notBefore) return { kind: "late" };
    const [{ txid, row }] = await tx
      .update(bookings)
      .set({ status: "cancelled" })
      .where(eq(bookings.id, old.id))
      .returning({ txid: sql<string>`pg_current_xact_id()::text`, row: bookings });
    await record(tx, row, { kind: "cancelled", by, reason }, alertsTo);
    id = old.id;
    return { kind: "done", txid };
  });
  if (outcome.kind === "done") sendSoon(id);
  return outcome;
}
