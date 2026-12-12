import "server-only";

import { and, eq, gt, lt, ne } from "drizzle-orm";

import { bookings, opening_hours, time_blocks } from "@/db/schema";

import { getDb } from "./db";
import type { Service } from "./site";
import { getSite } from "./site-data";
import {
  addDays,
  clinicDay,
  clinicInstant,
  formatLongDay,
  formatShortDay,
  formatTime,
  formatWeekday,
  weekdayOf,
} from "./time";

// Labels are formatted on the server so the browser's locale data can't cause a mismatch.
export type Opening = { start: string; time: string };
export type OpeningDay = {
  day: string;
  weekday: string;
  short: string;
  long: string;
  openings: Opening[];
};

/** A service patients can book, by id. */
export async function findService(id: unknown): Promise<Service | undefined> {
  const { services } = await getSite();
  return services.list.find((item) => item.visible && item.id === id);
}

/**
 * Free start times for a visit, one entry per day, starting at `from` (clinic day). When moving a
 * booking, pass its manage token: the time it has now counts as free.
 */
export async function getOpenings(
  visit: Pick<Service, "minutes">,
  from: string,
  dayCount: number,
  moving?: string,
): Promise<OpeningDay[]> {
  const now = new Date();
  const today = clinicDay(now);
  const rangeStart = clinicInstant(from, 0);
  const rangeEnd = clinicInstant(addDays(from, dayCount), 0);

  const db = getDb();
  const [{ booking }, hours, booked, blocked] = await Promise.all([
    getSite(),
    db.select().from(opening_hours),
    db
      .select({ starts_at: bookings.starts_at, ends_at: bookings.ends_at })
      .from(bookings)
      .where(
        and(
          eq(bookings.status, "booked"),
          lt(bookings.starts_at, rangeEnd),
          gt(bookings.ends_at, rangeStart),
          moving ? ne(bookings.manage_token, moving) : undefined,
        ),
      ),
    db
      .select({ starts_at: time_blocks.starts_at, ends_at: time_blocks.ends_at })
      .from(time_blocks)
      .where(and(lt(time_blocks.starts_at, rangeEnd), gt(time_blocks.ends_at, rangeStart))),
  ]);
  const taken = [...booked, ...blocked];
  const lastDay = addDays(today, booking.horizonDays);
  const earliest = now.getTime() + booking.noticeHours * 3_600_000;

  return Array.from({ length: dayCount }, (_, index) => {
    const day = addDays(from, index);
    const open = hours.find((row) => row.weekday === weekdayOf(day));
    const openings: Opening[] = [];
    if (booking.open && open && day >= today && day <= lastDay) {
      for (let m = open.opens; m + visit.minutes <= open.closes; m += booking.stepMinutes) {
        const start = clinicInstant(day, m);
        const end = new Date(start.getTime() + visit.minutes * 60_000);
        const free = !taken.some((row) => row.starts_at < end && row.ends_at > start);
        if (free && start.getTime() >= earliest)
          openings.push({ start: start.toISOString(), time: formatTime(start) });
      }
    }
    return {
      day,
      weekday: formatWeekday(day),
      short: formatShortDay(day),
      long: formatLongDay(day),
      openings,
    };
  });
}

/** True when a patient can really start then: open, not blocked or taken, with enough notice. */
export async function isOpening(
  visit: Pick<Service, "minutes">,
  start: Date,
  moving?: string,
): Promise<boolean> {
  const [day] = await getOpenings(visit, clinicDay(start), 1, moving);
  return day.openings.some((opening) => opening.start === start.toISOString());
}

/** Postgres reports a booking that overlaps another one as an exclusion violation. */
export function isOverlap(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return ("code" in error && error.code === "23P01") || isOverlap(error.cause);
}
