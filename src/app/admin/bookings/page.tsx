import { functionBaseUrl } from "@neon/env";
import { and, desc, eq, ilike, lt, or } from "drizzle-orm";
import Link from "next/link";

import { booking_events, bookings } from "@/db/schema";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { formatNumber, readNumber } from "@/lib/site";
import { loadSchedule, requireStaff } from "@/lib/staff";
import { clinicDay, clinicInstant, formatDate, formatStamp, formatTime } from "@/lib/time";

import { RealtimeRoot } from "../realtime-root";
import { Schedule } from "../schedule";
import { ContactLinks } from "../schedule-parts";

const views = [
  ["upcoming", "Upcoming"],
  ["past", "Past"],
  ["cancelled", "Cancelled"],
] as const;
const MAX_ROWS = 200;

type Props = { searchParams: Promise<{ show?: string | string[]; q?: string | string[] }> };

async function loadOld(show: "past" | "cancelled", search: string) {
  // Search for the typed text itself: % and _ are wildcards in LIKE.
  const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
  return getDb()
    .select({
      id: bookings.id,
      number: bookings.number,
      visit_name: bookings.visit_name,
      starts_at: bookings.starts_at,
      name: bookings.name,
      email: bookings.email,
      phone: bookings.phone,
      created_at: bookings.created_at,
      cancelled_at: booking_events.at,
      cancelled_by: booking_events.by,
      reason: booking_events.reason,
    })
    .from(bookings)
    // A booking is cancelled at most once, so this never repeats a row.
    .leftJoin(
      booking_events,
      and(eq(booking_events.booking_id, bookings.id), eq(booking_events.kind, "cancelled")),
    )
    .where(
      and(
        show === "past"
          ? and(eq(bookings.status, "booked"), lt(bookings.ends_at, new Date()))
          : eq(bookings.status, "cancelled"),
        or(
          ilike(bookings.name, pattern),
          ilike(bookings.email, pattern),
          ilike(bookings.phone, pattern),
          eq(bookings.number, readNumber(search)),
        ),
      ),
    )
    .orderBy(desc(bookings.starts_at))
    .limit(MAX_ROWS);
}

export default async function Bookings({ searchParams }: Props) {
  const user = await requireStaff("bookings");
  const query = await searchParams;
  const show = query.show === "past" || query.show === "cancelled" ? query.show : "upcoming";
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const schedule =
    show === "upcoming"
      ? await loadSchedule(user.id, clinicInstant(clinicDay(new Date()), 0))
      : null;
  const old = show === "upcoming" ? [] : await loadOld(show, search);

  return (
    <>
      <div className="admin-head">
        <h1>Bookings</h1>
        <form className="search">
          <input type="hidden" name="show" value={show} />
          <input
            key={search}
            type="search"
            name="q"
            defaultValue={search}
            aria-label="Search by name, email, phone or booking number"
            placeholder="Name, email, phone, number"
          />
          <button type="submit" className="button secondary small">
            Search
          </button>
        </form>
      </div>
      <nav aria-label="Bookings to show" className="tabs">
        {views.map(([key, label]) => (
          <Link
            key={key}
            href={{ query: { show: key, ...(search && { q: search }) } }}
            aria-current={key === show ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {schedule ? (
        <RealtimeRoot key={schedule.sealedQuery.queryFingerprint} url={env.realtimeUrl}>
          <Schedule {...schedule} summaryUrl={functionBaseUrl("summary")} search={search} />
        </RealtimeRoot>
      ) : old.length === 0 ? (
        <p className="muted">{search ? `Nothing matches “${search}”` : `No ${show} visits`}</p>
      ) : (
        <div className="table-scroll">
          <table className="records">
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Patient</th>
                <th scope="col">Visit</th>
                <th scope="col">Number</th>
                <th scope="col">Booked on</th>
                {show === "cancelled" && <th scope="col">Cancelled</th>}
              </tr>
            </thead>
            <tbody>
              {old.map((row) => (
                <tr key={row.id}>
                  <td>
                    {formatDate(row.starts_at)}, {formatTime(row.starts_at)}
                  </td>
                  <td>
                    <Link href={`/admin/bookings/${row.id}`}>
                      <strong>{row.name}</strong>
                    </Link>
                    <span className="muted">
                      <ContactLinks row={row} />
                    </span>
                  </td>
                  <td>{row.visit_name}</td>
                  <td>{formatNumber(row.number)}</td>
                  <td>{formatStamp(row.created_at)}</td>
                  {show === "cancelled" && (
                    <td>
                      {row.cancelled_at
                        ? `${formatStamp(row.cancelled_at)}, by ${row.cancelled_by}`
                        : "Time not recorded"}
                      {row.reason && <span className="muted">{row.reason}</span>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {old.length === MAX_ROWS && <p className="muted">Showing the newest {MAX_ROWS}. Search to find others</p>}
    </>
  );
}
