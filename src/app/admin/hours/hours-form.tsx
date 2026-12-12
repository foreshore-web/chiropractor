"use client";

import { type FormEvent, useState } from "react";

import { toClock, toMinutes, week } from "@/lib/time";

import { saveHours } from "../actions";
import { Status, useSave } from "../use-save";

type Hours = { weekday: number; opens: number; closes: number };
type Day = { open: boolean; opens: string; closes: string };

export function HoursForm({ hours, userId }: { hours: Hours[]; userId: string }) {
  const { busy, message, setMessage, save } = useSave();
  const [days, setDays] = useState<Record<number, Day>>(() =>
    Object.fromEntries(
      week.map(([weekday]) => {
        const row = hours.find((item) => item.weekday === weekday);
        return [
          weekday,
          { open: Boolean(row), opens: toClock(row?.opens ?? 540), closes: toClock(row?.closes ?? 1020) },
        ];
      }),
    ),
  );
  const [all, setAll] = useState({ opens: "09:00", closes: "17:00" });
  const openCount = Object.values(days).filter((day) => day.open).length;

  const change = (update: (day: Day, weekday: number) => Day) => {
    setDays((current) =>
      Object.fromEntries(
        Object.entries(current).map(([weekday, day]) => [weekday, update(day, Number(weekday))]),
      ),
    );
    setMessage({ text: "Not saved yet", bad: false });
  };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const rows = Object.entries(days)
      .filter(([, day]) => day.open)
      .map(([weekday, day]) => ({
        weekday: Number(weekday),
        opens: toMinutes(day.opens),
        closes: toMinutes(day.closes),
      }));
    save(
      () => saveHours(userId, rows),
      (result) =>
        result.ok ? "Saved. Existing bookings keep their times" : "Closing time must be after opening time.",
    );
  }

  return (
    <form onSubmit={submit} className="edit-form">
      <fieldset className="panel">
        <legend className="sr-only">Change all days at once</legend>
        <h2>Change all at once</h2>
        <div className="all-hours">
          <label>
            Opens
            <input
              type="time"
              value={all.opens}
              onChange={(event) => setAll({ ...all, opens: event.target.value })}
            />
          </label>
          <label>
            Closes
            <input
              type="time"
              value={all.closes}
              onChange={(event) => setAll({ ...all, closes: event.target.value })}
            />
          </label>
          <button
            type="button"
            className="button secondary"
            disabled={!all.opens || !all.closes || openCount === 0}
            onClick={() => change((day) => (day.open ? { ...day, ...all } : day))}
          >
            Apply to open days
          </button>
          <button
            type="button"
            className="button secondary"
            disabled={!all.opens || !all.closes}
            onClick={() => change(() => ({ open: true, ...all }))}
          >
            Open all 7 days
          </button>
        </div>
      </fieldset>
      <div>
        {week.map(([weekday, name]) => {
          const day = days[weekday];
          const set = (part: Partial<Day>) =>
            change((current, key) => (key === weekday ? { ...current, ...part } : current));
          return (
            <div key={weekday} className="hours-row">
              <label className="check">
                <input
                  type="checkbox"
                  checked={day.open}
                  onChange={(event) => set({ open: event.target.checked })}
                />
                {name}
              </label>
              {day.open ? (
                <>
                  <input
                    type="time"
                    aria-label={`${name} opens`}
                    value={day.opens}
                    onChange={(event) => set({ opens: event.target.value })}
                    required
                  />
                  <input
                    type="time"
                    aria-label={`${name} closes`}
                    value={day.closes}
                    onChange={(event) => set({ closes: event.target.value })}
                    required
                  />
                </>
              ) : (
                <span className="muted">Closed</span>
              )}
            </div>
          );
        })}
      </div>
      <div className="save-bar">
        <button type="submit" className="button small" disabled={busy}>
          Save hours
        </button>
        <Status message={message} />
      </div>
    </form>
  );
}
