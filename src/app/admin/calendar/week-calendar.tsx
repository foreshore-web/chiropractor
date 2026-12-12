"use client";

import Link from "next/link";
import { useState } from "react";

import { ArrowLeft, ArrowRight } from "@/components/icons";
import { formatNumber } from "@/lib/site";
import { addDays, clinicDay, clinicMinutes, formatDate, formatMinutes, formatStamp, formatTime } from "@/lib/time";

import { CancelButton, ContactLinks, LiveNotices, LiveStatus, PatientNote } from "../schedule-parts";
import { type ScheduleProps, useSchedule } from "../use-schedule";
import { DateMenu } from "./date-menu";
import { type Block, BlockForm, BlockList, BookForm, type ServiceChoice } from "./forms";

type Day = { day: string; label: string; opens: number | null; closes: number | null };
type Props = ScheduleProps & {
  today: string;
  monday: string;
  days: Day[];
  blocks: Block[];
  services: ServiceChoice[];
};

const HOUR_PX = 72;

/** The part of a time range that falls on `day`, in minutes after midnight. */
function partOf(day: string, start: Date, end: Date): [number, number] | null {
  const first = clinicDay(start);
  const last = clinicDay(end);
  if (first > day || last < day) return null;
  const from = first < day ? 0 : clinicMinutes(start);
  const to = last > day ? 1440 : clinicMinutes(end);
  return to > from ? [from, to] : null;
}

export function WeekCalendar({ today, monday, days, blocks, services, ...schedule }: Props) {
  const { rows, status, notice, cancel } = useSchedule(schedule);
  const [tab, setTab] = useState<"book" | "block">("book");
  // Clicking an empty time fills in the forms. `count` remakes them with the new time.
  const [draft, setDraft] = useState({ day: today > monday ? today : monday, minutes: 540, count: 0 });
  const [openId, setOpenId] = useState<string | null>(null);
  const selected = rows.find((row) => row.id === openId);

  const columns = days.map((day) => ({
    ...day,
    visits: rows.flatMap((row) => {
      const part = partOf(day.day, row.starts_at, row.ends_at);
      return part ? [{ row, part }] : [];
    }),
    blocked: blocks.flatMap((block) => {
      const part = partOf(day.day, block.starts_at, block.ends_at);
      return part ? [{ block, part }] : [];
    }),
  }));
  // Show opening hours, stretched to fit visits outside them.
  const edges = columns.flatMap(({ opens, closes, visits }) => [
    ...(opens === null || closes === null ? [] : [opens, closes]),
    ...visits.flatMap(({ part }) => part),
  ]);
  const top = Math.floor(Math.min(540, ...edges) / 60) * 60;
  const bottom = Math.ceil(Math.max(1020, ...edges) / 60) * 60;
  const place = ([from, to]: [number, number]) => {
    const start = Math.max(from, top);
    return {
      top: ((start - top) / 60) * HOUR_PX,
      height: ((Math.min(to, bottom) - start) / 60) * HOUR_PX,
    };
  };
  const hours = Array.from({ length: (bottom - top) / 60 }, (_, index) => top + index * 60);

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Calendar</h1>
          <p className="muted">
            {days[0].label} to {days[6].label}
          </p>
        </div>
        <div className="week-nav">
          <LiveStatus status={status} />
          <Link
            className="button secondary icon"
            href={`/admin/calendar?week=${addDays(monday, -7)}`}
            aria-label="Previous week"
          >
            <ArrowLeft />
          </Link>
          <DateMenu monday={monday} today={today} />
          <Link
            className="button secondary icon"
            href={`/admin/calendar?week=${addDays(monday, 7)}`}
            aria-label="Next week"
          >
            <ArrowRight />
          </Link>
        </div>
      </div>
      <LiveNotices status={status} notice={notice} />

      <div className="calendar-layout">
        <div className="calendar-scroll">
          <div className="calendar">
            <div className="calendar-hours" aria-hidden="true">
              {hours.map((minutes) => (
                <span key={minutes} style={{ height: HOUR_PX }} suppressHydrationWarning>
                  {formatMinutes(minutes)}
                </span>
              ))}
            </div>
            {columns.map((column) => (
              <section key={column.day} aria-label={column.label}>
                <h2 className={column.day === today ? "is-today" : undefined}>{column.label}</h2>
                {/* A shortcut for mouse users. The forms do the same with a keyboard. */}
                <div
                  className="calendar-day"
                  style={{ height: hours.length * HOUR_PX, backgroundSize: `100% ${HOUR_PX}px` }}
                  onClick={(event) => {
                    if (event.target !== event.currentTarget) return;
                    const offset = (event.nativeEvent.offsetY / HOUR_PX) * 60;
                    setDraft({
                      day: column.day,
                      minutes: top + Math.floor(offset / 30) * 30,
                      count: draft.count + 1,
                    });
                    setOpenId(null);
                  }}
                >
                  {column.opens === null || column.closes === null ? (
                    <div className="closed-time" style={place([top, bottom])} />
                  ) : (
                    <>
                      <div className="closed-time" style={place([top, column.opens])} />
                      <div className="closed-time" style={place([column.closes, bottom])} />
                    </>
                  )}
                  {column.blocked.map(({ block, part }) => (
                    <div key={block.id} className="blocked-time" style={place(part)}>
                      {block.reason || "Blocked"}
                    </div>
                  ))}
                  {column.visits.map(({ row, part }) => (
                    <button
                      key={row.id}
                      type="button"
                      className="visit"
                      style={place(part)}
                      aria-pressed={row.id === openId}
                      onClick={() => setOpenId(row.id)}
                      suppressHydrationWarning
                    >
                      {formatTime(row.starts_at)} <strong>{row.name}</strong>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>

        <aside className="stack">
          {selected && (
            <section className="panel" aria-label="Selected visit">
              <h2>{selected.name}</h2>
              <p className="chosen">
                <strong>
                  {formatDate(selected.starts_at)}, {formatTime(selected.starts_at)}
                </strong>
                <span>{selected.visit_name}</span>
                <span>Booking {formatNumber(selected.number)}</span>
                <span>Made {formatStamp(selected.created_at)}</span>
              </p>
              <PatientNote note={selected.note} />
              <p>
                <ContactLinks row={selected} />
              </p>
              <Link href={`/admin/bookings/${selected.id}`}>History and details</Link>
              <CancelButton
                key={selected.id}
                name={selected.name}
                onCancel={(reason) => cancel(selected.id, reason)}
              />
            </section>
          )}
          <section className="panel">
            <div className="switch" role="group" aria-label="What to add">
              <button type="button" aria-pressed={tab === "book"} onClick={() => setTab("book")}>
                Add booking
              </button>
              <button type="button" aria-pressed={tab === "block"} onClick={() => setTab("block")}>
                Block time
              </button>
            </div>
            {tab === "book" ? (
              <BookForm key={draft.count} userId={schedule.userId} draft={draft} services={services} />
            ) : (
              <BlockForm key={draft.count} userId={schedule.userId} draft={draft} />
            )}
          </section>
          <BlockList userId={schedule.userId} blocks={blocks} />
        </aside>
      </div>
    </>
  );
}
