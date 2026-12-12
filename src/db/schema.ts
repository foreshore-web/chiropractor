import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import type { Areas } from "../lib/areas";
import type { NoteContent, Profile } from "../lib/patient-schema";

// Property names match column names on purpose: Realtime builds live rows from
// Postgres result names, so a different name would give live rows different keys.

// The migration also adds an exclusion constraint, bookings_no_overlap, which Drizzle
// can't express: two bookings with status 'booked' can never overlap in time.
export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Secret in the patient's manage link. Never send it to staff or other visitors.
    manage_token: uuid("manage_token").notNull().unique().defaultRandom(),
    // What patients type, with their email, to find the booking. Random, so it can't be guessed.
    number: text("number")
      .notNull()
      .unique()
      .default(sql`upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))`),
    visit: text("visit").notNull(),
    // Copied at booking time, so renaming or removing a service never changes old bookings.
    visit_name: text("visit_name").notNull().default(""),
    starts_at: timestamp("starts_at", { withTimezone: true }).notNull(),
    ends_at: timestamp("ends_at", { withTimezone: true }).notNull(),
    status: text("status", { enum: ["booked", "cancelled"] }).notNull().default("booked"),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    /** What the patient wants the clinic to know before the visit. */
    note: text("note").notNull().default(""),
    /** Hours before the visit to email a reminder. */
    reminders: integer("reminders").array().notNull().default(sql`'{}'`),
    patient_id: uuid("patient_id").references((): AnyPgColumn => patients.id),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("bookings_starts_at_idx").on(t.starts_at),
    index("bookings_email_idx").on(t.email),
    index("bookings_patient_idx").on(t.patient_id),
    check("bookings_valid_range", sql`${t.ends_at} > ${t.starts_at}`),
    check("bookings_valid_status", sql`${t.status} in ('booked', 'cancelled')`),
  ],
);

/** Everything that happened to a booking. Rows are only ever added. */
export const booking_events = pgTable(
  "booking_events",
  {
    id: serial("id").primaryKey(),
    booking_id: uuid("booking_id").notNull().references(() => bookings.id),
    kind: text("kind", { enum: ["booked", "changed", "cancelled"] }).notNull(),
    /** "patient", a staff email, or empty when it wasn't recorded. */
    by: text("by").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    reason: text("reason").notNull().default(""),
    visit_name: text("visit_name").notNull(),
    starts_at: timestamp("starts_at", { withTimezone: true }).notNull(),
    /** Only for changes: what it was before. */
    old_visit_name: text("old_visit_name"),
    old_starts_at: timestamp("old_starts_at", { withTimezone: true }),
  },
  (t) => [index("booking_events_booking_idx").on(t.booking_id)],
);

/** Emails to send or already sent. Saved with the booking, so none gets lost. See src/lib/mail.ts. */
export const emails = pgTable(
  "emails",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    booking_id: uuid("booking_id").notNull().references(() => bookings.id),
    /** The event it tells about. Reminders have none. */
    event_id: integer("event_id").references(() => booking_events.id),
    kind: text("kind", { enum: ["booked", "changed", "cancelled", "reminder", "alert"] }).notNull(),
    recipient: text("recipient").notNull(),
    send_after: timestamp("send_after", { withTimezone: true }).notNull().defaultNow(),
    claimed_at: timestamp("claimed_at", { withTimezone: true }),
    sent_at: timestamp("sent_at", { withTimezone: true }),
    attempts: integer("attempts").notNull().default(0),
    error: text("error").notNull().default(""),
  },
  (t) => [
    index("emails_booking_idx").on(t.booking_id),
    index("emails_waiting_idx").on(t.send_after).where(sql`${t.sent_at} is null`),
  ],
);

/** Patient files, for the office only. Patients never sign in and never see them. */
export const patients = pgTable(
  "patients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    file_number: serial("file_number").notNull().unique(),
    name: text("name").notNull(),
    email: text("email").notNull().default(""),
    phone: text("phone").notNull().default(""),
    birth_date: date("birth_date", { mode: "string" }),
    /** Shown in red at the top of the file, such as allergies. */
    alerts: text("alerts").notNull().default(""),
    /** Everything else, described in src/lib/patient-schema.ts. */
    profile: jsonb("profile").$type<Partial<Profile>>().notNull().default({}),
    archived: boolean("archived").notNull().default(false),
    /** Set when this was a second file for the same person. New bookings follow it. */
    merged_into: uuid("merged_into").references((): AnyPgColumn => patients.id),
    /** Goes up with every save, so two people can't overwrite each other. */
    version: integer("version").notNull().default(1),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("patients_email_idx").on(t.email)],
);

/** Visit notes. Never deleted: a wrong one is struck out, and patient_log keeps earlier versions. */
export const patient_notes = pgTable(
  "patient_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    patient_id: uuid("patient_id").notNull().references(() => patients.id),
    booking_id: uuid("booking_id").references(() => bookings.id),
    visit_date: date("visit_date", { mode: "string" }).notNull(),
    content: jsonb("content").$type<Partial<NoteContent>>().notNull(),
    written_by: text("written_by").notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    version: integer("version").notNull().default(1),
    /** Why it was struck out. Empty for a note that counts. */
    struck: text("struck").notNull().default(""),
  },
  (t) => [index("patient_notes_patient_idx").on(t.patient_id)],
);

/** Who opened or changed a patient file. Rows are only ever added. */
export const patient_log = pgTable(
  "patient_log",
  {
    id: serial("id").primaryKey(),
    patient_id: uuid("patient_id").notNull().references(() => patients.id),
    note_id: uuid("note_id").references(() => patient_notes.id),
    action: text("action").notNull(),
    by: text("by").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    /** What was saved before the change. */
    before: jsonb("before"),
  },
  (t) => [index("patient_log_patient_idx").on(t.patient_id)],
);

/** Weekly opening hours, in minutes after midnight, clinic time. No row means closed. */
export const opening_hours = pgTable(
  "opening_hours",
  {
    weekday: integer("weekday").primaryKey(), // 0 is Sunday
    opens: integer("opens").notNull(),
    closes: integer("closes").notNull(),
  },
  (t) => [
    check("opening_hours_weekday", sql`${t.weekday} between 0 and 6`),
    check("opening_hours_range", sql`${t.opens} >= 0 and ${t.closes} <= 1440 and ${t.closes} > ${t.opens}`),
  ],
);

/** Time patients can't book online: holidays, lunch, training. Staff can still book into it. */
export const time_blocks = pgTable(
  "time_blocks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    starts_at: timestamp("starts_at", { withTimezone: true }).notNull(),
    ends_at: timestamp("ends_at", { withTimezone: true }).notNull(),
    reason: text("reason").notNull().default(""),
  },
  (t) => [check("time_blocks_valid_range", sql`${t.ends_at} > ${t.starts_at}`)],
);

/**
 * Every saved state of the website's content. The newest row is live, and restoring an old one
 * adds a copy of it. No rows means the defaults in src/lib/site-schema.ts.
 */
export const site_versions = pgTable("site_versions", {
  id: serial("id").primaryKey(),
  content: jsonb("content").notNull(),
  note: text("note").notNull(),
  saved_by: text("saved_by").notNull(),
  saved_at: timestamp("saved_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Neon Auth users who may open the admin. */
export const staff = pgTable("staff", {
  user_id: uuid("user_id").primaryKey(),
  /** Admin areas they may use, from src/lib/areas.ts. null means full access. */
  areas: text("areas").array().$type<Areas>(),
});

/** One-time links that give admin access. Only a hash is stored, so the table can't leak a link. */
export const staff_invites = pgTable("staff_invites", {
  token_hash: text("token_hash").primaryKey(),
  areas: text("areas").array().$type<Areas>(),
  expires_at: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/** People who signed up for the newsletter on the website. */
export const newsletter_signups = pgTable("newsletter_signups", {
  email: text("email").primaryKey(),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
