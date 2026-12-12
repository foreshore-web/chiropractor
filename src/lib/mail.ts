import { connect as connectPlain } from "node:net";
import { connect as connectSecure } from "node:tls";

import { and, desc, eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { createTransport } from "nodemailer";

import { booking_events, bookings, emails } from "../db/schema";

import { calendarFile } from "./calendar-links";
import { calendarEvent, type EmailKind, type EmailVisit, renderEmail } from "./email-content";
import { latest } from "./site-content";
import type { SiteContent } from "./site-schema";

// Sends the rows of the `emails` table. The website does it right after a booking, and the
// `reminders` Neon Function every hour for reminders and retries. It must not import Next.js code.

const MAX_ATTEMPTS = 6;
const BATCH = 20;

const sender = () => process.env.EMAIL_FROM || process.env.SMTP_USER;
/** False until the mail settings from the README are set. Emails then wait. */
export const mailReady = () => Boolean(process.env.SMTP_HOST && sender() && process.env.APP_URL);

const TIMEOUT = 15_000;

function connect() {
  const host = process.env.SMTP_HOST!;
  const port = Number(process.env.SMTP_PORT || 465);
  const local = host === "127.0.0.1";
  const secure = port === 465;
  return createTransport({
    host,
    port,
    secure,
    // Nodemailer looks up the address itself and may pick an IPv6 one that Cloudflare can't reach.
    // Connecting by name leaves that choice to the platform.
    getSocket(_, callback) {
      const socket = secure
        ? connectSecure({ host, port, servername: host })
        : connectPlain({ host, port });
      const fail = (error: Error) => callback(error);
      const giveUp = () => socket.destroy(new Error("The mail server did not answer"));
      socket.once("error", fail);
      socket.setTimeout(TIMEOUT, giveUp);
      socket.once(secure ? "secureConnect" : "connect", () => {
        socket.off("error", fail);
        socket.off("timeout", giveUp);
        callback(null, { connection: socket, secured: secure });
      });
    },
    // Never send patient details over an unencrypted connection, except to this computer.
    requireTLS: port !== 465 && !local,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
    connectionTimeout: TIMEOUT,
    socketTimeout: 30_000,
  });
}

const imageBase = () => `${process.env.AWS_ENDPOINT_URL_S3}/uploads/`;

type Message = { id: string; to: string; kind: EmailKind; visit: EmailVisit; token: string };

async function send(site: SiteContent, { id, to, kind, visit, token }: Message) {
  const siteUrl = process.env.APP_URL!.replace(/\/+$/, "");
  const manage = `${siteUrl}/booking/${token}`;
  const links = {
    site: siteUrl,
    manage,
    calendar: `${manage}/calendar`,
    admin: `${siteUrl}/admin/bookings/${visit.id}`,
  };
  const { subject, html, text } = renderEmail({ site, kind, visit, links, imageBase: imageBase() });
  const transport = connect();
  try {
    await transport.sendMail({
      // The same id on a retry lets mail apps drop a double.
      messageId: `<${id}@${new URL(siteUrl).hostname}>`,
      from: { name: site.clinic.name, address: sender()! },
      // Patients answer to the clinic, not to the sending account.
      replyTo: site.clinic.emails[0].address,
      to,
      subject,
      html,
      text,
      attachments:
        kind === "booked" || kind === "changed"
          ? [
              {
                filename: "visit.ics",
                content: calendarFile(calendarEvent(site, visit)),
                contentType: "text/calendar; charset=utf-8; method=PUBLISH",
              },
            ]
          : [],
    });
  } finally {
    transport.close();
  }
}

/** Sends a made-up confirmation, to check the mail settings. */
export const sendTest = (site: SiteContent, to: string, visit: EmailVisit) =>
  send(site, { id: crypto.randomUUID(), to, kind: "booked", visit, token: "test" });

/** Sends what is due: one booking's emails, or everyone's that are due within `aheadMinutes`. */
export async function sendDue(
  db: NodePgDatabase,
  { bookingId, aheadMinutes = 0 }: { bookingId?: string; aheadMinutes?: number } = {},
): Promise<{ sent: number; failed: number }> {
  const result = { sent: 0, failed: 0 };
  if (!mailReady()) return result;

  // Claiming the rows first means the website and the function never send the same one. A claim
  // ends after 10 minutes, in case the sender stopped halfway. Old emails are no use to anyone.
  const claimed = await db
    .update(emails)
    .set({ claimed_at: sql`now()`, attempts: sql`${emails.attempts} + 1` })
    .where(
      sql`${emails.id} in (
        select id from emails
        where sent_at is null and attempts < ${MAX_ATTEMPTS}
          and send_after between now() - interval '2 days' and now() + make_interval(mins => ${aheadMinutes})
          and (claimed_at is null or claimed_at < now() - interval '10 minutes')
          ${bookingId ? sql`and booking_id = ${bookingId}` : sql``}
        order by send_after limit ${BATCH} for update skip locked)`,
    )
    .returning();
  if (claimed.length === 0) return result;

  const site = await latest(db);
  for (const email of claimed) {
    const mine = eq(emails.id, email.id);
    try {
      const [booking] = await db.select().from(bookings).where(eq(bookings.id, email.booking_id));
      const [newest] = await db
        .select()
        .from(booking_events)
        .where(eq(booking_events.booking_id, booking.id))
        .orderBy(desc(booking_events.id))
        .limit(1);
      const isAlert = email.kind === "alert";
      const outdated =
        email.kind === "reminder"
          ? booking.status === "cancelled" || booking.starts_at <= new Date()
          : !isAlert && email.event_id !== newest.id;
      if (outdated) {
        await db.delete(emails).where(mine);
        continue;
      }
      const event = email.event_id
        ? (await db.select().from(booking_events).where(eq(booking_events.id, email.event_id)))[0]
        : null;
      await send(site, {
        id: email.id,
        to: email.recipient,
        kind: email.kind,
        token: booking.manage_token,
        visit: {
          ...booking,
          // An alert tells what happened then, even if the booking changed again since.
          ...(event && { visit_name: event.visit_name, starts_at: event.starts_at, event: event.kind }),
          old_starts_at: event?.old_starts_at,
          hasNote: booking.note !== "",
        },
      });
      await db.update(emails).set({ sent_at: sql`now()`, error: "" }).where(mine);
      result.sent++;
    } catch (error) {
      result.failed++;
      const reason = error instanceof Error ? error.message : String(error);
      console.warn("[mail] not sent", email.id, reason);
      await db
        .update(emails)
        .set({ error: reason.slice(0, 300) })
        .where(and(mine, sql`sent_at is null`));
    }
  }
  return result;
}
