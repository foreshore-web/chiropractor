"use client";

import { type FormEvent, useState } from "react";

import { formatNumber } from "@/lib/site";
import { toClock, toMinutes } from "@/lib/time";

import { addBlock, addBooking, removeBlock } from "../actions";
import { Status, useSave } from "../use-save";

export type Block = { id: string; starts_at: Date; ends_at: Date; reason: string; label: string };
export type ServiceChoice = { id: string; name: string; minutes: number };
type Draft = { day: string; minutes: number };

export function BookForm({
  userId,
  draft,
  services,
}: {
  userId: string;
  draft: Draft;
  services: ServiceChoice[];
}) {
  const { busy, message, save } = useSave();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const text = (name: string) => String(values.get(name));
    const result = await save(
      () =>
        addBooking(userId, {
          visit: text("visit"),
          day: text("day"),
          minutes: toMinutes(text("time")),
          name: text("name"),
          phone: text("phone"),
          email: text("email"),
          note: text("note"),
          remind: values.has("remind"),
        }),
      (outcome) => {
        if (outcome.ok) return `Booked. The booking number is ${formatNumber(outcome.number!)}`;
        return outcome.reason === "TAKEN"
          ? "That overlaps another visit. Pick another time."
          : "Check the details. The phone number needs at least 7 characters.";
      },
    );
    if (result?.ok) form.reset();
  }

  return (
    <form onSubmit={submit} className="side-form">
      <label>
        Service
        <select name="visit">
          {services.map((service) => (
            <option key={service.id} value={service.id}>
              {service.name}, {service.minutes} min
            </option>
          ))}
        </select>
      </label>
      <div className="pair">
        <label>
          Day
          <input type="date" name="day" defaultValue={draft.day} required />
        </label>
        <label>
          Time
          <input type="time" name="time" defaultValue={toClock(draft.minutes)} required />
        </label>
      </div>
      <label>
        Patient name
        <input name="name" maxLength={100} required />
      </label>
      <label>
        Patient phone
        <input name="phone" type="tel" maxLength={30} required />
      </label>
      <label>
        Patient email, if they have one
        <input name="email" type="email" maxLength={200} />
      </label>
      <label>
        Anything to know before the visit
        <textarea name="note" rows={2} maxLength={1000} />
      </label>
      <label className="check">
        <input type="checkbox" name="remind" defaultChecked />
        Email a reminder the day before
      </label>
      <button type="submit" className="button small" disabled={busy}>
        Add booking
      </button>
      <Status message={message} />
    </form>
  );
}

export function BlockForm({ userId, draft }: { userId: string; draft: Draft }) {
  const { busy, message, save } = useSave();
  const [allDay, setAllDay] = useState(true);
  const [from, setFrom] = useState(draft.day);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const text = (name: string) => String(values.get(name));
    save(
      () =>
        addBlock(userId, {
          from,
          to: text("to"),
          starts: allDay ? null : toMinutes(text("starts")),
          ends: allDay ? null : toMinutes(text("ends")),
          reason: text("reason"),
        }),
      (result) => {
        if (!result.ok) return "The end must be after the start.";
        if (!result.count) return "Blocked";
        return `Blocked. ${result.count} booked ${result.count === 1 ? "visit stays" : "visits stay"} booked inside it`;
      },
    );
  }

  return (
    <form onSubmit={submit} className="side-form">
      <label className="check">
        <input type="checkbox" checked={allDay} onChange={(event) => setAllDay(event.target.checked)} />
        Whole days
      </label>
      <div className="pair">
        <label>
          First day
          <input
            type="date"
            name="from"
            value={from}
            required
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label>
          Last day
          {/* Follows the first day until it is changed. */}
          <input key={from} type="date" name="to" defaultValue={from} min={from} required />
        </label>
      </div>
      {!allDay && (
        <div className="pair">
          <label>
            From
            <input type="time" name="starts" defaultValue={toClock(draft.minutes)} required />
          </label>
          <label>
            Until
            <input
              type="time"
              name="ends"
              defaultValue={toClock(Math.min(draft.minutes + 60, 1439))}
              required
            />
          </label>
        </div>
      )}
      <label>
        Reason, only staff see it
        <input name="reason" maxLength={120} />
      </label>
      <button type="submit" className="button small" disabled={busy}>
        Block time
      </button>
      <Status message={message} />
    </form>
  );
}

export function BlockList({ userId, blocks }: { userId: string; blocks: Block[] }) {
  const { busy, message, save } = useSave();
  return (
    <section className="panel">
      <h2>Blocked time</h2>
      {blocks.length === 0 && <p className="muted">Nothing blocked from this week on</p>}
      <ul className="plain block-list">
        {blocks.map((block) => (
          <li key={block.id}>
            <span>
              {block.label}
              {block.reason && <span className="muted">{block.reason}</span>}
            </span>
            <button
              type="button"
              className="text-button"
              disabled={busy}
              onClick={() =>
                save(
                  () => removeBlock(userId, block.id),
                  (result) => (result.ok ? "Block removed" : "Couldn’t remove it. Try again."),
                )
              }
            >
              Remove<span className="sr-only"> block on {block.label}</span>
            </button>
          </li>
        ))}
      </ul>
      <Status message={message} />
    </section>
  );
}
