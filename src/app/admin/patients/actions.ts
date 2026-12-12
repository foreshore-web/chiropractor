"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { bookings, patient_log, patient_notes, patients } from "@/db/schema";
import type { Tx } from "@/lib/bookings";
import { getDb } from "@/lib/db";
import { noteSchema, type PatientValues, patientSchema, readFile } from "@/lib/patient-schema";
import { getStaff } from "@/lib/staff";

import type { AdminResult } from "../actions";

const signedOut: AdminResult = { ok: false, reason: "SIGNED_OUT" };
const changed: AdminResult = { ok: false, reason: "CHANGED" };
const invalid = (message?: string, path?: PropertyKey[]): AdminResult => ({
  ok: false,
  reason: "INVALID",
  message,
  path: path?.map(String),
});
const fromZod = (error: z.ZodError) => invalid(error.issues[0].message, error.issues[0].path);

/** Splits form values into the table's own columns and the rest. */
function toRow({ name, email, phone, birth_date, alerts, ...profile }: PatientValues) {
  return { name, email, phone, birth_date: birth_date || null, alerts, profile };
}

export async function createPatient(pageUserId: string, raw: unknown): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "patients");
  if (!user) return signedOut;
  const input = patientSchema.safeParse(raw);
  if (!input.success) return fromZod(input.error);
  const id = await getDb().transaction(async (tx) => {
    const [row] = await tx.insert(patients).values(toRow(input.data)).returning({ id: patients.id });
    await tx.insert(patient_log).values({ patient_id: row.id, action: "File opened", by: user.email });
    return row.id;
  });
  return { ok: true, id };
}

/** Saves the whole file. `version` is the one the form was loaded with. */
export async function savePatient(
  pageUserId: string,
  rawId: string,
  version: number,
  raw: unknown,
): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "patients");
  if (!user) return signedOut;
  const id = z.uuid().safeParse(rawId);
  const input = patientSchema.safeParse(raw);
  if (!id.success) return invalid();
  if (!input.success) return fromZod(input.error);
  return getDb().transaction(async (tx): Promise<AdminResult> => {
    const [before] = await tx.select().from(patients).where(eq(patients.id, id.data)).for("update");
    if (!before) return invalid();
    if (before.version !== version) return changed;
    await tx
      .update(patients)
      .set({ ...toRow(input.data), version: before.version + 1 })
      .where(eq(patients.id, id.data));
    const { name, email, phone, birth_date, alerts, profile } = before;
    await tx.insert(patient_log).values({
      patient_id: id.data,
      action: "Details changed",
      by: user.email,
      before: { name, email, phone, birth_date, alerts, ...profile },
    });
    return { ok: true, version: before.version + 1 };
  });
}

export async function setArchived(
  pageUserId: string,
  rawId: string,
  archived: boolean,
): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "patients");
  if (!user) return signedOut;
  const id = z.uuid().safeParse(rawId);
  if (!id.success || typeof archived !== "boolean") return invalid();
  return getDb().transaction(async (tx): Promise<AdminResult> => {
    const rows = await tx
      .update(patients)
      .set({ archived })
      .where(and(eq(patients.id, id.data), isNull(patients.merged_into)))
      .returning({ id: patients.id });
    if (rows.length === 0) return invalid();
    const action = archived ? "Archived" : "Taken out of the archive";
    await tx.insert(patient_log).values({ patient_id: id.data, action, by: user.email });
    return { ok: true };
  });
}

// Notes

const noteInput = z.object({
  visit_date: z.iso.date("Add the date of the visit"),
  booking_id: z.uuid().nullable(),
  content: noteSchema.refine(
    ({ kind, consent: _, ...rest }) =>
      // "Missed visit" says enough on its own.
      kind === "missed" || Object.values(rest).some((value) => value.length > 0),
    "Write something in the note first",
  ),
});

export async function addNote(pageUserId: string, rawPatient: string, raw: unknown): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "patients");
  if (!user) return signedOut;
  const patientId = z.uuid().safeParse(rawPatient);
  const input = noteInput.safeParse(raw);
  if (!patientId.success) return invalid();
  if (!input.success) return fromZod(input.error);
  const { booking_id } = input.data;
  return getDb().transaction(async (tx): Promise<AdminResult> => {
    // Locked, so the file can't be merged away while the note is saved.
    const [patient] = await tx
      .select({ merged: patients.merged_into })
      .from(patients)
      .where(eq(patients.id, patientId.data))
      .for("share");
    if (!patient || patient.merged) return invalid("This file was merged into another one. Reload the page.");
    if (booking_id) {
      const [own] = await tx
        .select({ id: bookings.id })
        .from(bookings)
        .where(and(eq(bookings.id, booking_id), eq(bookings.patient_id, patientId.data)));
      if (!own) return invalid("That visit belongs to another file.");
    }
    const [note] = await tx
      .insert(patient_notes)
      .values({ ...input.data, patient_id: patientId.data, written_by: user.email })
      .returning({ id: patient_notes.id });
    await tx
      .insert(patient_log)
      .values({ patient_id: patientId.data, note_id: note.id, action: "Note added", by: user.email });
    return { ok: true, id: note.id };
  });
}

type Note = typeof patient_notes.$inferSelect;

/** Keeps the note's present text in the log, so a change never loses anything. */
const keepOld = (tx: Tx, note: Note, action: string, by: string) =>
  tx.insert(patient_log).values({
    patient_id: note.patient_id,
    note_id: note.id,
    action,
    by,
    before: { visit_date: note.visit_date, content: note.content },
  });

async function lockNote(tx: Tx, id: string): Promise<Note | undefined> {
  const [note] = await tx.select().from(patient_notes).where(eq(patient_notes.id, id)).for("update");
  return note;
}

export async function editNote(
  pageUserId: string,
  rawId: string,
  version: number,
  raw: unknown,
): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "patients");
  if (!user) return signedOut;
  const id = z.uuid().safeParse(rawId);
  const input = noteInput.safeParse(raw);
  if (!id.success) return invalid();
  if (!input.success) return fromZod(input.error);
  const { visit_date, content } = input.data;
  return getDb().transaction(async (tx): Promise<AdminResult> => {
    const note = await lockNote(tx, id.data);
    if (!note || note.struck || note.version !== version) return changed;
    await keepOld(tx, note, "Note changed", user.email);
    await tx
      .update(patient_notes)
      .set({ visit_date, content, version: note.version + 1 })
      .where(eq(patient_notes.id, note.id));
    return { ok: true };
  });
}

/** Notes are never deleted. A wrong one stays readable, crossed out, with the reason. */
export async function strikeNote(pageUserId: string, rawId: string, rawReason: string): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "patients");
  if (!user) return signedOut;
  const id = z.uuid().safeParse(rawId);
  const reason = z.string().trim().min(1).max(300).safeParse(rawReason);
  if (!id.success || !reason.success) return invalid("Write why the note is wrong.");
  return getDb().transaction(async (tx): Promise<AdminResult> => {
    const note = await lockNote(tx, id.data);
    if (!note || note.struck) return changed;
    await keepOld(tx, note, "Note struck out", user.email);
    await tx
      .update(patient_notes)
      .set({ struck: `${reason.data} (${user.email})` })
      .where(eq(patient_notes.id, note.id));
    return { ok: true };
  });
}

// Bookings in the wrong file, and two files for the same person

async function findFile(tx: Tx, typed: string) {
  const number = readFile(String(typed));
  if (!number) return null;
  const [row] = await tx
    .select({ id: patients.id, number: patients.file_number })
    .from(patients)
    .where(and(eq(patients.file_number, number), isNull(patients.merged_into)));
  return row ?? null;
}

export async function moveBookingToFile(
  pageUserId: string,
  rawBooking: string,
  typed: string,
): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "patients");
  if (!user) return signedOut;
  const bookingId = z.uuid().safeParse(rawBooking);
  if (!bookingId.success) return invalid();
  return getDb().transaction(async (tx): Promise<AdminResult> => {
    const target = await findFile(tx, typed);
    if (!target) return invalid("There is no file with that number.");
    const [booking] = await tx
      .select()
      .from(bookings)
      .where(eq(bookings.id, bookingId.data))
      .for("update");
    if (!booking) return invalid();
    if (booking.patient_id === target.id) return invalid("It is already in that file.");
    if ((await tx.$count(patient_notes, eq(patient_notes.booking_id, booking.id))) > 0)
      return invalid("This visit already has a note in its file, so it can’t move.");
    await tx.update(bookings).set({ patient_id: target.id }).where(eq(bookings.id, booking.id));
    if (booking.patient_id)
      await tx.insert(patient_log).values({
        patient_id: booking.patient_id,
        action: `Booking ${booking.number} moved to another file`,
        by: user.email,
      });
    await tx
      .insert(patient_log)
      .values({ patient_id: target.id, action: `Booking ${booking.number} moved here`, by: user.email });
    return { ok: true };
  });
}

/** Moves everything into another file of the same person. This file stays, empty and archived. */
export async function mergeInto(pageUserId: string, rawId: string, typed: string): Promise<AdminResult> {
  const user = await getStaff(pageUserId, "patients");
  if (!user) return signedOut;
  const id = z.uuid().safeParse(rawId);
  if (!id.success) return invalid();
  return getDb().transaction(async (tx): Promise<AdminResult> => {
    // The same lock as when a booking looks for its file.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('patients'))`);
    const target = await findFile(tx, typed);
    if (!target) return invalid("There is no file with that number.");
    if (target.id === id.data) return invalid("That is this same file.");
    const [old] = await tx
      .update(patients)
      .set({ archived: true, merged_into: target.id })
      .where(and(eq(patients.id, id.data), isNull(patients.merged_into)))
      .returning({ number: patients.file_number });
    if (!old) return invalid();
    // Files merged into this one earlier follow along.
    await tx.update(patients).set({ merged_into: target.id }).where(eq(patients.merged_into, id.data));
    await tx.update(bookings).set({ patient_id: target.id }).where(eq(bookings.patient_id, id.data));
    await tx
      .update(patient_notes)
      .set({ patient_id: target.id })
      .where(eq(patient_notes.patient_id, id.data));
    await tx.insert(patient_log).values([
      { patient_id: id.data, action: `Merged into file ${target.number}`, by: user.email },
      { patient_id: target.id, action: `File ${old.number} merged into this one`, by: user.email },
    ]);
    return { ok: true, id: target.id };
  });
}
