"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";

import { ArrowLeft, ArrowRight, Calendar } from "@/components/icons";
import type { OpeningDay } from "@/lib/openings";
import { formatPrice, groupServices, PRESET_REMINDER, reminderChoices, type Service } from "@/lib/site";
import { addDays, formatLongDay, weekStart } from "@/lib/time";

import { bookVisit, changeVisit } from "./actions";
import { ReasonFields, readReason } from "./reason-fields";

type Props = {
  services: Service[];
  showPrices: boolean;
  phone: string;
  maxUpcoming: number;
  today: string;
  lastDay: string;
  initialVisit: string;
  initialFrom: string;
  initialDays: OpeningDay[];
  initialStart: string | null;
  /** Manage token of a booking to move, instead of making a new one. */
  moving?: string;
};

const firstOpenDay = (days: OpeningDay[]) => days.find((day) => day.openings.length > 0)?.day ?? null;

export function BookingFlow(props: Props) {
  const { moving, phone, showPrices } = props;
  const messages = {
    taken: "That time was just taken. Pick another one.",
    paused: `Online booking was just paused. Call ${phone}.`,
    limit: `You already have ${props.maxUpcoming} upcoming visits. Call ${phone} to book more.`,
    same: "That is the visit you already have. Pick another time or visit type.",
    late: `It is too late to change this visit online. Call ${phone}.`,
    invalid: moving
      ? `This visit can’t be changed any more. Call ${phone}.`
      : "Check your details. The phone number needs at least 10 digits.",
  };
  const router = useRouter();
  const [visit, setVisit] = useState(props.initialVisit);
  const [from, setFrom] = useState(props.initialFrom);
  const [days, setDays] = useState(props.initialDays);
  const linked = props.initialDays.find((day) =>
    day.openings.some((opening) => opening.start === props.initialStart),
  );
  const [day, setDay] = useState(linked?.day ?? firstOpenDay(props.initialDays));
  const [start, setStart] = useState(linked ? props.initialStart : null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [dateNote, setDateNote] = useState<string | null>(null);
  const datePicker = useRef<HTMLInputElement>(null);
  // Only the newest request may update the screen.
  const request = useRef(0);

  const shown = days.find((item) => item.day === day);
  const chosen = shown?.openings.find((opening) => opening.start === start);
  const chosenVisit = props.services.find((item) => item.id === visit)!;
  const chosenPrice = formatPrice(chosenVisit.price, showPrices);

  /** Loads a week. With `wanted`, selects that day, or says why it can't. */
  async function load(nextVisit: string, nextFrom: string, wanted?: string) {
    const id = ++request.current;
    setVisit(nextVisit);
    setFrom(nextFrom);
    setStart(null);
    setDateNote(null);
    setLoading(true);
    try {
      const response = await fetch(
        `/api/openings?visit=${nextVisit}&from=${nextFrom}${moving ? `&moving=${moving}` : ""}`,
      );
      if (!response.ok) throw new Error(String(response.status));
      const next: OpeningDay[] = await response.json();
      if (id !== request.current) return;
      setDays(next);
      const isOpen = (day: string | null) =>
        next.some((item) => item.day === day && item.openings.length > 0);
      setDay((current) => {
        const target = wanted ?? current;
        return isOpen(target) ? target : firstOpenDay(next);
      });
      if (wanted && !isOpen(wanted)) setDateNote(`No openings on ${formatLongDay(wanted)}`);
    } catch {
      if (id !== request.current) return;
      setDays([]);
      setDay(null);
      setMessage(`Couldn’t load times. Try again or call ${phone}.`);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }

  function pickDate(picked: string) {
    if (!picked) return;
    // Some phones let people pick dates outside the allowed range.
    if (picked < props.today || picked > props.lastDay) {
      setDateNote(`Pick a date from today to ${formatLongDay(props.lastDay)}`);
      return;
    }
    load(visit, weekStart(props.today, picked), picked);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!chosen) return;
    const values = new FormData(event.currentTarget);
    setSending(true);
    setMessage(null);
    try {
      if (moving) {
        const { kind } = await changeVisit({
          token: moving,
          visit,
          start: chosen.start,
          reason: readReason(values),
        });
        if (kind === "changed") {
          router.push(`/booking/${moving}`);
          return;
        }
        setMessage(messages[kind]);
        if (kind === "taken") await load(visit, from);
        setSending(false);
        return;
      }
      const result = await bookVisit({
        visit,
        start: chosen.start,
        name: String(values.get("name")),
        email: String(values.get("email")),
        phone: String(values.get("phone")),
        note: String(values.get("note")),
        reminders: reminderChoices.map(([hours]) => hours).filter((hours) => values.has(`remind-${hours}`)),
      });
      if (result.kind === "booked") {
        router.push(`/booking/${result.token}`);
        return;
      }
      setMessage(messages[result.kind]);
      if (result.kind === "taken") await load(visit, from);
    } catch {
      setMessage(`Couldn’t ${moving ? "change" : "book"} the visit. Try again or call ${phone}.`);
    }
    setSending(false);
  }

  return (
    <div className="book-grid">
      <div className="book-choices">
        <fieldset>
          <legend>
            <h2>Visit type</h2>
          </legend>
          {groupServices(props.services).map((group) => (
            <div key={group.name} role="group" aria-label={group.name}>
              <h3>{group.name}</h3>
              <div className="visit-options">
                {group.visits.map((item) => (
                  <label key={item.id} className="option">
                    <input
                      type="radio"
                      name="visit"
                      checked={visit === item.id}
                      onChange={() => {
                        setMessage(null);
                        load(item.id, from);
                      }}
                    />
                    <span>
                      <strong>{item.name}</strong>
                      <span className="muted">{item.summary}</span>
                      <span className="option-facts">
                        {[`${item.minutes} min`, formatPrice(item.price, showPrices)].filter(Boolean).join(", ")}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </fieldset>

        <section aria-label="Day and time" aria-busy={loading}>
          <div className="week-head">
            <h2>Day and time</h2>
            <div className="week-nav">
              <button
                type="button"
                className="button secondary icon"
                aria-label="Previous week"
                disabled={loading || from <= props.today}
                onClick={() => load(visit, addDays(from, -7))}
              >
                <ArrowLeft />
              </button>
              <span className="date-picker">
                <button
                  type="button"
                  className="button secondary icon"
                  aria-label="Pick a date"
                  disabled={loading}
                  onClick={() => datePicker.current?.showPicker()}
                >
                  <Calendar />
                </button>
                {/* The browser's own calendar, opened by the button above. */}
                <input
                  ref={datePicker}
                  type="date"
                  aria-hidden="true"
                  tabIndex={-1}
                  min={props.today}
                  max={props.lastDay}
                  value={day ?? from}
                  onChange={(event) => pickDate(event.target.value)}
                />
              </span>
              <button
                type="button"
                className="button secondary icon"
                aria-label="Next week"
                disabled={loading || addDays(from, 7) > props.lastDay}
                onClick={() => load(visit, addDays(from, 7))}
              >
                <ArrowRight />
              </button>
            </div>
          </div>
          <div className="days">
            {days.map((item) => (
              <button
                key={item.day}
                type="button"
                className="day"
                aria-pressed={item.day === day}
                aria-label={`${item.long}, ${item.openings.length || "no"} openings`}
                disabled={loading || item.openings.length === 0}
                onClick={() => {
                  setDay(item.day);
                  setStart(null);
                  setDateNote(null);
                }}
              >
                <span>{item.weekday}</span>
                <span>{item.short}</span>
              </button>
            ))}
          </div>
          <p role="status" className="date-note">
            {dateNote}
          </p>
          {shown ? (
            <>
              <h3>{shown.long}</h3>
              <div className="times">
                {shown.openings.map((opening) => (
                  <button
                    key={opening.start}
                    type="button"
                    className="time"
                    aria-pressed={opening.start === start}
                    disabled={loading}
                    onClick={() => {
                      setStart(opening.start);
                      setMessage(null);
                    }}
                  >
                    {opening.time}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="muted">{loading ? "Loading times" : "No openings this week"}</p>
          )}
        </section>
      </div>

      <form className="details" onSubmit={submit}>
        <h2>{moving ? "New time" : "Your details"}</h2>
        <p className="chosen" aria-live="polite">
          {chosen && shown ? (
            <>
              <strong>
                {shown.long}, {chosen.time}
              </strong>
              <span>
                {chosenVisit.name}, {chosenVisit.minutes} min
                {chosenPrice && `, ${chosenPrice.toLowerCase()}`}
              </span>
            </>
          ) : (
            <span>Pick a time first</span>
          )}
        </p>
        {showPrices && !chosenPrice && <p className="muted">The clinic will confirm the price of this visit.</p>}
        {moving ? (
          <ReasonFields label="Why are you changing it?" />
        ) : (
          <>
            <label>
              Name
              <input name="name" autoComplete="name" maxLength={100} required />
            </label>
            <label>
              Email
              <input name="email" type="email" autoComplete="email" maxLength={200} required />
            </label>
            <label>
              Phone
              <input name="phone" type="tel" autoComplete="tel" maxLength={30} required />
            </label>
            <label>
              Anything we should know before your visit?
              <textarea name="note" rows={3} maxLength={1000} aria-describedby="note-hint" />
              <span id="note-hint" className="muted">
                Optional. Such as what hurts, an injury, allergies or pregnancy. Only clinic staff see it.
              </span>
            </label>
            <fieldset className="reminders">
              <legend>Email me a reminder</legend>
              {reminderChoices.map(([hours, label]) => (
                <label key={hours} className="check">
                  <input type="checkbox" name={`remind-${hours}`} defaultChecked={hours === PRESET_REMINDER} />
                  {label}
                </label>
              ))}
            </fieldset>
          </>
        )}
        {message && (
          <p role="alert" className="notice">
            {message}
          </p>
        )}
        <button type="submit" className="button" disabled={!chosen || sending}>
          {moving ? (sending ? "Saving" : "Save change") : sending ? "Booking" : "Book visit"}
        </button>
      </form>
    </div>
  );
}
