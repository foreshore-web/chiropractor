import { asc, gt } from "drizzle-orm";

import { opening_hours, time_blocks } from "@/db/schema";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { getSite } from "@/lib/site-data";
import { loadSchedule, requireStaff } from "@/lib/staff";
import {
  addDays,
  clinicDay,
  clinicInstant,
  formatDate,
  formatShortDay,
  formatTime,
  formatWeekday,
  readDay,
  weekdayOf,
} from "@/lib/time";

import { RealtimeRoot } from "../realtime-root";
import { WeekCalendar } from "./week-calendar";

/** "Monday, December 14, all day" or "Monday, December 14, 12:00 p.m. to 1:00 p.m." */
function describeBlock(start: Date, end: Date): string {
  const first = clinicDay(start);
  const wholeDays =
    +start === +clinicInstant(first, 0) && +end === +clinicInstant(clinicDay(end), 0);
  if (wholeDays) {
    const last = addDays(clinicDay(end), -1);
    return last === first
      ? `${formatDate(start)}, all day`
      : `${formatDate(start)} to ${formatDate(clinicInstant(last, 0))}`;
  }
  return first === clinicDay(end)
    ? `${formatDate(start)}, ${formatTime(start)} to ${formatTime(end)}`
    : `${formatDate(start)}, ${formatTime(start)} to ${formatDate(end)}, ${formatTime(end)}`;
}

type Props = { searchParams: Promise<{ week?: string | string[] }> };

export default async function Calendar({ searchParams }: Props) {
  const user = await requireStaff("calendar");
  const today = clinicDay(new Date());
  const picked = readDay((await searchParams).week) ?? today;
  const monday = addDays(picked, -((weekdayOf(picked) + 6) % 7));
  const since = clinicInstant(monday, 0);

  const db = getDb();
  const [{ services }, schedule, hours, blocks] = await Promise.all([
    getSite(),
    loadSchedule(user.id, since),
    db.select().from(opening_hours),
    db.select().from(time_blocks).where(gt(time_blocks.ends_at, since)).orderBy(asc(time_blocks.starts_at)),
  ]);
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = addDays(monday, index);
    const open = hours.find((row) => row.weekday === weekdayOf(day));
    return {
      day,
      label: `${formatWeekday(day)} ${formatShortDay(day)}`,
      opens: open?.opens ?? null,
      closes: open?.closes ?? null,
    };
  });

  return (
    <RealtimeRoot key={schedule.sealedQuery.queryFingerprint} url={env.realtimeUrl}>
      <WeekCalendar
        key={monday}
        {...schedule}
        today={today}
        monday={monday}
        days={days}
        blocks={blocks.map((block) => ({
          ...block,
          label: describeBlock(block.starts_at, block.ends_at),
        }))}
        services={services.list.map(({ id, name, minutes }) => ({ id, name, minutes }))}
      />
    </RealtimeRoot>
  );
}
