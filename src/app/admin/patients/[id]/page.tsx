import { and, desc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";

import { booking_events, bookings, patient_log, patient_notes, patients } from "@/db/schema";
import { getDb } from "@/lib/db";
import { ageOn, formatFile, noteKinds, noteSchema, patientSchema } from "@/lib/patient-schema";
import { requireStaff } from "@/lib/staff";
import { clinicDay, formatDate, formatFullDay, formatStamp, formatTime } from "@/lib/time";

import { ContactLinks, PatientNote } from "../../schedule-parts";
import { describeValue, noteGroups, patientGroups } from "../form-fields";
import { FileTools, NoteForm, NoteTools, PatientForm } from "../forms";

const tabs = [
  ["notes", "Visits and notes"],
  ["details", "Details"],
  ["record", "Who opened or changed it"],
] as const;

type Saved = { visit_date: string; content: unknown };

/** A note in words, leaving out everything that is empty. */
function NoteText({ content }: { content: unknown }) {
  const values: Record<string, unknown> = noteSchema.parse(content);
  const facts = noteGroups
    .flatMap((group) => group.fields)
    .filter((field) => field.name !== "kind")
    .map((field) => ({ label: field.label, text: describeValue(field, values[field.name]) }))
    .filter((fact) => fact.text);
  return (
    <dl className="facts">
      {facts.map((fact) => (
        <div key={fact.label}>
          <dt>{fact.label}</dt>
          <dd>{fact.text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What differs between a saved version of the details and the present ones. */
function describeChange(before: Record<string, unknown>, after: Record<string, unknown>) {
  return patientGroups
    .flatMap((group) => group.fields)
    .map((field) => ({
      label: field.label,
      was: describeValue(field, before[field.name]),
      is: describeValue(field, after[field.name]),
    }))
    .filter((item) => item.was !== item.is);
}

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string | string[]; visit?: string | string[] }>;
};

export default async function PatientFile({ params, searchParams }: Props) {
  const user = await requireStaff("patients");
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const query = await searchParams;
  const tab = tabs.find(([key]) => key === query.tab)?.[0] ?? "notes";

  const db = getDb();
  const [patient] = await db.select().from(patients).where(eq(patients.id, id.data));
  if (!patient) notFound();
  if (patient.merged_into) redirect(`/admin/patients/${patient.merged_into}`);

  // Once per person every 10 minutes, so reloads after a save don't fill the record.
  await db.execute(sql`
    insert into patient_log (patient_id, action, by)
    select ${patient.id}::uuid, 'File opened to read', ${user.email}
    where not exists (
      select 1 from patient_log where patient_id = ${patient.id} and by = ${user.email}
        and action = 'File opened to read' and at > now() - interval '10 minutes')`);

  const [visits, notes, log] = await Promise.all([
    db
      .select({
        id: bookings.id,
        visit_name: bookings.visit_name,
        starts_at: bookings.starts_at,
        ends_at: bookings.ends_at,
        status: bookings.status,
        note: bookings.note,
        reason: booking_events.reason,
      })
      .from(bookings)
      .leftJoin(
        booking_events,
        and(eq(booking_events.booking_id, bookings.id), eq(booking_events.kind, "cancelled")),
      )
      .where(eq(bookings.patient_id, patient.id))
      .orderBy(desc(bookings.starts_at)),
    db
      .select()
      .from(patient_notes)
      .where(eq(patient_notes.patient_id, patient.id))
      .orderBy(desc(patient_notes.visit_date), desc(patient_notes.created_at)),
    // Notes keep their own history when files are merged, so find log rows by note as well.
    db
      .select()
      .from(patient_log)
      .where(
        sql`${patient_log.patient_id} = ${patient.id} or ${patient_log.note_id} in
          (select id from patient_notes where patient_id = ${patient.id})`,
      )
      .orderBy(desc(patient_log.id)),
  ]);

  const now = new Date();
  const today = clinicDay(now);
  const { name, email, phone, birth_date, alerts, profile } = patient;
  const values = patientSchema.parse({ name, email, phone, birth_date: birth_date ?? "", alerts, ...profile });
  const choices = visits
    .filter((visit) => visit.status === "booked")
    .map((visit) => ({
      id: visit.id,
      day: clinicDay(visit.starts_at),
      label: `${formatStamp(visit.starts_at)}, ${visit.visit_name}`,
    }));
  const picked = choices.find((visit) => visit.id === query.visit)?.id ?? null;
  const facts = [
    ["Main complaint", values.mainComplaint],
    ["Goals", values.goals],
    ["Conditions", values.conditions],
    ["Medications", values.medications],
    ["Allergies", values.allergies],
    ["Emergency", [values.emergencyName, values.emergencyRelation, values.emergencyPhone].filter(Boolean).join(", ")],
    ["Insurance", [values.insurer, values.policyNumber, values.memberId].filter(Boolean).join(", ")],
    ["Consent to treatment", values.treatmentConsentOn && formatFullDay(values.treatmentConsentOn)],
  ].filter(([, text]) => text);

  // Walks back from the present details, so each row shows only what that save changed.
  let newer: Record<string, unknown> = values;
  const changes = new Map<number, ReturnType<typeof describeChange>>();
  for (const row of log)
    if (row.action === "Details changed" && row.patient_id === patient.id) {
      const before = row.before as Record<string, unknown>;
      changes.set(row.id, describeChange(before, newer));
      newer = before;
    }

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>{name}</h1>
          <p className="muted">
            {formatFile(patient.file_number)}
            {values.preferredName && `, goes by ${values.preferredName}`}
            {values.pronouns && `, ${values.pronouns}`}
            {birth_date && `, born ${formatFullDay(birth_date)}, age ${ageOn(birth_date, today)}`}
            {patient.archived && ", archived"}
          </p>
          <p className="muted">
            <ContactLinks row={patient} />
          </p>
        </div>
        <Link href="/admin/patients" className="button secondary small no-print">
          All files
        </Link>
      </div>
      {alerts && (
        <p className="notice">
          <strong>Alert</strong>
          <br />
          <span className="prose">{alerts}</span>
        </p>
      )}
      <nav aria-label="Parts of the file" className="tabs no-print">
        {tabs.map(([key, label]) => (
          <Link
            key={key}
            href={`/admin/patients/${patient.id}${key === "notes" ? "" : `?tab=${key}`}`}
            prefetch={false}
            aria-current={key === tab ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>

      {tab === "details" && (
        <PatientForm userId={user.id} patientId={patient.id} version={patient.version} initial={values} />
      )}

      {tab === "record" && (
        <ul className="plain timeline">
          {log.map((row) => (
            <li key={row.id}>
              <strong>{row.action}</strong>
              <span className="muted">
                {formatStamp(row.at)}
                {row.by && `, by ${row.by}`}
              </span>
              {changes.get(row.id)?.map((item) => (
                <span key={item.label}>
                  {item.label}: {item.was || "empty"} → {item.is || "empty"}
                </span>
              ))}
            </li>
          ))}
        </ul>
      )}

      {tab === "notes" && (
        <div className="admin-columns">
          <div className="stack">
            <details key={picked} open={picked !== null || undefined} className="panel new-note no-print">
              <summary>Write a note</summary>
              <NoteForm
                userId={user.id}
                patientId={patient.id}
                visits={choices}
                bookingId={picked}
                today={today}
              />
            </details>
            {notes.length === 0 && <p className="muted">No notes yet</p>}
            {notes.map((note) => {
              const older = log.filter((row) => row.note_id === note.id && row.action === "Note changed");
              const visit = visits.find((item) => item.id === note.booking_id);
              const content = noteSchema.parse(note.content);
              return (
                <article key={note.id} className="panel note">
                  <h2>
                    {formatFullDay(note.visit_date)}, {noteKinds[content.kind].toLowerCase()}
                  </h2>
                  <p className="muted">
                    {visit && `${visit.visit_name}. `}Written {formatStamp(note.created_at)} by {note.written_by}
                  </p>
                  {note.struck ? (
                    <>
                      <p className="notice">Struck out: {note.struck}</p>
                      <details className="struck">
                        <summary>Show the note</summary>
                        <NoteText content={note.content} />
                      </details>
                    </>
                  ) : (
                    <>
                      <NoteText content={note.content} />
                      <NoteTools
                        key={note.version}
                        userId={user.id}
                        patientId={patient.id}
                        visits={choices}
                        bookingId={null}
                        today={today}
                        note={{
                          id: note.id,
                          version: note.version,
                          visit_date: note.visit_date,
                          booking_id: note.booking_id,
                          content,
                        }}
                      />
                    </>
                  )}
                  {older.length > 0 && (
                    <details className="no-print">
                      <summary>
                        {older.length} earlier {older.length === 1 ? "version" : "versions"}
                      </summary>
                      {older.map((row) => {
                        const saved = row.before as Saved;
                        return (
                          <div key={row.id} className="older">
                            <p className="muted">
                              {formatFullDay(saved.visit_date)}. Replaced {formatStamp(row.at)} by {row.by}
                            </p>
                            <NoteText content={saved.content} />
                          </div>
                        );
                      })}
                    </details>
                  )}
                </article>
              );
            })}
          </div>
          <div className="stack">
            <section className="panel">
              <h2>At a glance</h2>
              {facts.length === 0 && (
                <p className="muted">
                  Nothing filled in yet. <Link href={`/admin/patients/${patient.id}?tab=details`}>Add details</Link>
                </p>
              )}
              <dl className="facts">
                {facts.map(([label, text]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{text}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section className="panel">
              <h2>Bookings</h2>
              {visits.length === 0 && <p className="muted">None</p>}
              <ul className="plain block-list">
                {visits.map((visit) => (
                  <li key={visit.id}>
                    <span>
                      <Link href={`/admin/bookings/${visit.id}`}>
                        {formatDate(visit.starts_at)}, {formatTime(visit.starts_at)}
                      </Link>
                      <span className="muted">
                        {visit.visit_name}
                        {visit.status === "cancelled"
                          ? `, cancelled${visit.reason ? `: ${visit.reason}` : ""}`
                          : visit.ends_at > now && ", upcoming"}
                      </span>
                      <PatientNote note={visit.note} />
                      {visit.status === "booked" && !notes.some((note) => note.booking_id === visit.id) && (
                        <Link
                          href={`/admin/patients/${patient.id}?visit=${visit.id}`}
                          prefetch={false}
                          className="no-print"
                        >
                          Write a note
                        </Link>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
            <FileTools userId={user.id} patientId={patient.id} archived={patient.archived} />
          </div>
        </div>
      )}
    </>
  );
}
