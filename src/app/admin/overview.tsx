"use client";

import Link from "next/link";

import type { ScheduleRow } from "@/lib/staff";
import { addDays, clinicDay, formatLongDay } from "@/lib/time";

import { LiveNotices, LiveStatus, VisitList } from "./schedule-parts";
import { type ScheduleProps, useSchedule } from "./use-schedule";

type Props = ScheduleProps & {
  today: string;
  /** Days to list, both included. null lists the next few visits. */
  range: { from: string; to: string } | null;
};

const NEXT_VISITS = 6;

function describeRange({ from, to }: { from: string; to: string }, today: string) {
  if (from !== to) return `Visits, ${formatLongDay(from)} to ${formatLongDay(to)}`;
  return from === today ? "Visits today" : `Visits, ${formatLongDay(from)}`;
}

/** Big counts, date filters and the matching visits, all live. */
export function Overview({ today, range, ...schedule }: Props) {
  const { rows, status, notice, cancel } = useSchedule(schedule);
  const now = new Date();
  const on = (row: ScheduleRow, from: string, to: string) => {
    const day = clinicDay(row.starts_at);
    return day >= from && day <= to;
  };
  const weekEnd = addDays(today, 6);
  const tomorrow = addDays(today, 1);
  const upcoming = rows.filter((row) => row.starts_at > now);
  const cards = [
    { label: "Booked today", count: rows.filter((row) => on(row, today, today)).length, from: today, to: today },
    {
      label: "Next 7 days",
      count: rows.filter((row) => on(row, today, weekEnd)).length,
      from: today,
      to: weekEnd,
    },
    { label: "All upcoming", count: upcoming.length, from: null, to: null },
  ];
  const isShown = (from: string | null, to: string | null) =>
    range ? range.from === from && range.to === to : from === null;
  const link = (from: string, to: string) => `/admin?from=${from}&to=${to}`;
  const listed = range ? rows.filter((row) => on(row, range.from, range.to)) : upcoming.slice(0, NEXT_VISITS);

  return (
    <>
      <div className="stat-cards">
        {cards.map(({ label, count, from, to }) => (
          <Link
            key={label}
            href={from && to ? link(from, to) : "/admin"}
            aria-current={isShown(from, to) ? "true" : undefined}
          >
            <span>{label}</span>
            <strong data-testid={label} suppressHydrationWarning>
              {count}
            </strong>
            <span className="muted">{count === 1 ? "visit" : "visits"}</span>
          </Link>
        ))}
      </div>
      <section className="panel">
        <div className="schedule-head">
          <h2>{range ? describeRange(range, today) : "Next visits"}</h2>
          <LiveStatus status={status} />
        </div>
        {/* Remade with each range, so the fields follow the links. */}
        <form key={`${range?.from} ${range?.to}`} className="date-filter">
          <div className="quick-dates">
            <Link href={link(today, today)} aria-current={isShown(today, today) ? "true" : undefined}>
              Today
            </Link>
            <Link href={link(tomorrow, tomorrow)} aria-current={isShown(tomorrow, tomorrow) ? "true" : undefined}>
              Tomorrow
            </Link>
            <Link href={link(today, weekEnd)} aria-current={isShown(today, weekEnd) ? "true" : undefined}>
              7 days
            </Link>
          </div>
          <label>
            From
            <input type="date" name="from" defaultValue={range?.from ?? today} required />
          </label>
          <label>
            To
            <input type="date" name="to" defaultValue={range?.to ?? today} required />
          </label>
          <button type="submit" className="button secondary">
            Show
          </button>
          {range && <Link href="/admin">Clear</Link>}
        </form>
        <LiveNotices status={status} notice={notice} />
        <VisitList
          rows={listed}
          onCancel={cancel}
          empty={range ? "No visits on these dates" : "No upcoming visits. New bookings appear here live"}
        />
        {!range && upcoming.length > NEXT_VISITS && (
          <p>
            <Link href="/admin/bookings">See all {upcoming.length} upcoming visits</Link>
          </p>
        )}
      </section>
    </>
  );
}
