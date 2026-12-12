"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { ArrowLeft, ArrowRight, Calendar } from "@/components/icons";
import { addDays, formatLongDay, formatMonth, weekdayOf } from "@/lib/time";

const mondayOf = (day: string) => addDays(day, -((weekdayOf(day) + 6) % 7));
const monthStart = (day: string) => `${day.slice(0, 7)}-01`;

/** Calendar button between the week arrows. Picking a day opens its week. */
export function DateMenu({ monday, today }: { monday: string; today: string }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(monthStart(monday));
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const leave = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      box.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", leave);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", leave);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const first = mondayOf(month);
  const next = monthStart(addDays(month, 31));
  const weeks = Math.ceil((Date.parse(next) - Date.parse(first)) / 604_800_000);
  const days = Array.from({ length: weeks * 7 }, (_, index) => addDays(first, index));

  return (
    <div ref={box} className="date-menu">
      <button
        type="button"
        className="button secondary icon"
        aria-label="Pick a date"
        aria-expanded={open}
        onClick={() => {
          setMonth(monthStart(monday));
          setOpen(!open);
        }}
      >
        <Calendar />
      </button>
      {open && (
        <div role="dialog" aria-label="Pick a date" className="date-panel">
          <div className="date-panel-head">
            <button
              type="button"
              className="button secondary icon"
              aria-label="Previous month"
              onClick={() => setMonth(monthStart(addDays(month, -1)))}
            >
              <ArrowLeft />
            </button>
            <strong aria-live="polite">{formatMonth(month)}</strong>
            <button
              type="button"
              className="button secondary icon"
              aria-label="Next month"
              onClick={() => setMonth(next)}
            >
              <ArrowRight />
            </button>
          </div>
          <div className="date-grid">
            {["M", "T", "W", "T", "F", "S", "S"].map((letter, index) => (
              <span key={index} className="muted" aria-hidden="true">
                {letter}
              </span>
            ))}
            {days.map((day) => (
              <Link
                key={day}
                href={`/admin/calendar?week=${day}`}
                aria-label={formatLongDay(day)}
                aria-current={day === today ? "date" : undefined}
                className={[
                  mondayOf(day) === monday && "in-week",
                  day.slice(0, 7) !== month.slice(0, 7) && "other-month",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => setOpen(false)}
              >
                {Number(day.slice(8))}
              </Link>
            ))}
          </div>
          <Link href="/admin/calendar" className="button small" onClick={() => setOpen(false)}>
            Today
          </Link>
        </div>
      )}
    </div>
  );
}
