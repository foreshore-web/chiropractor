import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { booking_events, bookings, emails, patients } from "@/db/schema";
import { can } from "@/lib/areas";
import { getDb } from "@/lib/db";
import { mailReady } from "@/lib/mail";
import { formatFile } from "@/lib/patient-schema";
import { describeReminders, formatNumber } from "@/lib/site";
import { requireStaff } from "@/lib/staff";
import { formatDate, formatStamp, formatTime } from "@/lib/time";

import { ContactLinks } from "../../schedule-parts";
import { CancelHere, MoveToFile } from "./controls";

const eventNames = { booked: "Booked", changed: "Changed", cancelled: "Cancelled" };
const emailNames = {
  booked: "Confirmation",
  changed: "Change confirmation",
  cancelled: "Cancellation",
  reminder: "Reminder",
  alert: "Alert to the clinic",
};
const when = (date: Date) => `${formatDate(date)}, ${formatTime(date)}`;

function emailStatus(email: typeof emails.$inferSelect) {
  if (email.sent_at) return `Sent ${formatStamp(email.sent_at)}`;
  if (email.error) return `Not sent: ${email.error}`;
  if (email.send_after > new Date()) return `Planned for ${formatStamp(email.send_after)}`;
  return mailReady() ? "Sending" : "Not sent, email sending isn’t set up";
}

export default async function BookingDetails({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff("bookings", "calendar");
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const db = getDb();
  const [[found], events, mail] = await Promise.all([
    db
      .select({
        booking: bookings,
        file: { id: patients.id, number: patients.file_number, name: patients.name },
      })
      .from(bookings)
      .leftJoin(patients, eq(patients.id, bookings.patient_id))
      .where(eq(bookings.id, id.data)),
    db
      .select()
      .from(booking_events)
      .where(eq(booking_events.booking_id, id.data))
      .orderBy(asc(booking_events.id)),
    db.select().from(emails).where(eq(emails.booking_id, id.data)).orderBy(asc(emails.send_after)),
  ]);
  if (!found) notFound();
  const { booking, file } = found;
  const cancelled = booking.status === "cancelled";

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>{booking.name}</h1>
          <p className="muted">
            Booking {formatNumber(booking.number)}
            {cancelled && ", cancelled"}
          </p>
        </div>
        {can(user.areas, "bookings") && (
          <Link href="/admin/bookings" className="button secondary small">
            All bookings
          </Link>
        )}
      </div>
      <div className="admin-columns">
        <div className="stack">
          <section className="panel">
            <h2>Visit</h2>
            <p className="chosen">
              <strong>{when(booking.starts_at)}</strong>
              <span>{booking.visit_name}</span>
              <span>Booked {formatStamp(booking.created_at)}</span>
            </p>
            <p>
              <ContactLinks row={booking} />
            </p>
            <h3>What the patient wants us to know</h3>
            <p className="prose">{booking.note || <span className="muted">Nothing written</span>}</p>
          </section>
          <section className="panel">
            <h2>History</h2>
            <ol className="plain timeline">
              {events.map((event) => (
                <li key={event.id}>
                  <strong>{eventNames[event.kind]}</strong>
                  <span className="muted">
                    {formatStamp(event.at)}
                    {event.by && (event.by === "patient" ? ", by the patient" : `, by ${event.by}`)}
                  </span>
                  {event.kind === "changed" && event.old_starts_at ? (
                    <span>
                      From {event.old_visit_name}, {when(event.old_starts_at)}
                      <br />
                      To {event.visit_name}, {when(event.starts_at)}
                    </span>
                  ) : (
                    <span>
                      {event.visit_name}, {when(event.starts_at)}
                    </span>
                  )}
                  {event.reason && <span>Reason: {event.reason}</span>}
                </li>
              ))}
            </ol>
            {cancelled && !events.some((event) => event.kind === "cancelled") && (
              <p className="muted">Cancelled before history was kept, so the time isn’t known</p>
            )}
          </section>
        </div>
        <div className="stack">
          {!cancelled && booking.ends_at > new Date() && (
            <CancelHere userId={user.id} id={booking.id} name={booking.name} />
          )}
          {can(user.areas, "patients") && (
            <section className="panel">
              <h2>Patient file</h2>
              {file && (
                <Link href={`/admin/patients/${file.id}`} prefetch={false}>
                  {formatFile(file.number)}, {file.name}
                </Link>
              )}
              <MoveToFile userId={user.id} bookingId={booking.id} />
            </section>
          )}
          <section className="panel">
            <h2>Emails</h2>
            {booking.reminders.length > 0 && (
              <p className="muted">Asked for a reminder {describeReminders(booking.reminders)}</p>
            )}
            {mail.length === 0 && <p className="muted">{booking.email ? "None" : "No email address"}</p>}
            <ul className="plain block-list">
              {mail.map((email) => (
                <li key={email.id}>
                  <span>
                    {emailNames[email.kind]}
                    <span className="muted">{emailStatus(email)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
