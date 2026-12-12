"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";

import { noteSchema, type PatientValues, patientSchema } from "@/lib/patient-schema";

import type { AdminResult } from "../actions";
import { Fields, type Values } from "../fields";
import { Status, useSave } from "../use-save";
import { addNote, createPatient, editNote, mergeInto, savePatient, setArchived, strikeNote } from "./actions";
import { basicFields, type Group, noteGroups, patientGroups } from "./form-fields";

const CHANGED = "Someone else changed this while you were writing. Copy your text, then reload the page.";
const problem = (result: AdminResult) =>
  result.ok
    ? ""
    : result.reason === "CHANGED"
      ? CHANGED
      : (result.message ?? "Couldn’t save. Check the form and try again.");

/** Warns before closing the tab with unsaved work. */
function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}

type GroupsProps = { groups: Group[]; values: Values; onChange: (next: Values) => void };

function Groups({ groups, values, onChange }: GroupsProps) {
  return groups.map((group) => {
    const shown = group.fields.some(({ when }) => !when || when.is.includes(String(values[when.field])));
    return (
      shown && (
        <fieldset key={group.title} className="field-group">
          <legend>{group.title}</legend>
          <Fields fields={group.fields} values={values} imageBase="" onChange={onChange} />
        </fieldset>
      )
    );
  });
}

export function NewPatient({ userId }: { userId: string }) {
  const router = useRouter();
  const { busy, message, save } = useSave();
  const [values, setValues] = useState<Values>({ name: "", phone: "", email: "", birth_date: "", alerts: "" });

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await save(() => createPatient(userId, values), problem);
    if (result?.ok) router.push(`/admin/patients/${result.id}?tab=details`);
  }
  return (
    <details className="panel new-patient">
      <summary>New patient file</summary>
      <p className="muted">Bookings open a file by themselves. Use this for someone who hasn’t booked</p>
      <form onSubmit={submit} className="side-form">
        <div className="field-group">
          <Fields fields={basicFields} values={values} imageBase="" onChange={setValues} />
        </div>
        <div>
          <button type="submit" className="button small" disabled={busy}>
            Open file
          </button>
        </div>
        <Status message={message} />
      </form>
    </details>
  );
}

type DetailsProps = { userId: string; patientId: string; version: number; initial: PatientValues };

export function PatientForm({ userId, patientId, version, initial }: DetailsProps) {
  const { busy, message, setMessage, save } = useSave();
  const [values, setValues] = useState<Values>(initial);
  const [saved, setSaved] = useState<Values>(initial);
  const [base, setBase] = useState(version);
  const dirty = values !== saved;
  useUnsavedWarning(dirty);

  async function submit(event: FormEvent) {
    event.preventDefault();
    // Typing may continue while the save runs, so remember exactly what was sent.
    const sent = values;
    const result = await save(
      () => savePatient(userId, patientId, base, sent),
      (outcome) => (outcome.ok ? "Saved" : problem(outcome)),
    );
    if (!result?.ok) return;
    setBase(result.version!);
    setSaved(sent);
  }
  return (
    <form onSubmit={submit} className="edit-form">
      <Groups
        groups={patientGroups}
        values={values}
        onChange={(next) => {
          setValues(next);
          setMessage(null);
        }}
      />
      <div className="save-bar">
        <button type="submit" className="button small" disabled={busy || !dirty}>
          Save details
        </button>
        <Status message={message ?? (dirty ? { text: "Not saved yet", bad: false } : null)} />
      </div>
    </form>
  );
}

type NoteProps = {
  userId: string;
  patientId: string;
  /** Visits of this patient that a note can belong to. */
  visits: { id: string; label: string; day: string }[];
  /** Visit to write about, from the link. */
  bookingId: string | null;
  today: string;
  /** Set when editing. */
  note?: { id: string; version: number; visit_date: string; booking_id: string | null; content: Values };
  onDone?: () => void;
};

export function NoteForm({ userId, patientId, visits, bookingId, today, note, onDone }: NoteProps) {
  const router = useRouter();
  const { busy, message, save } = useSave();
  const blank = () => {
    const visit = visits.find((item) => item.id === bookingId);
    return {
      booking_id: visit?.id ?? null,
      visit_date: visit?.day ?? today,
      content: noteSchema.parse({}) as Values,
    };
  };
  const [start, setStart] = useState(note ?? blank);
  const [draft, setDraft] = useState(start);
  const dirty = draft !== start;
  useUnsavedWarning(dirty);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const { booking_id, visit_date, content } = draft;
    const input = { booking_id, visit_date, content };
    const result = await save(
      () =>
        note ? editNote(userId, note.id, note.version, input) : addNote(userId, patientId, input),
      (outcome) => (outcome.ok ? "Note saved" : problem(outcome)),
    );
    if (!result?.ok) return;
    if (note) {
      onDone?.();
      return;
    }
    const next = { ...blank(), booking_id: null, visit_date: today };
    setStart(next);
    setDraft(next);
    // Leave the link that picked the visit, so the next note starts empty.
    if (bookingId) router.replace(`/admin/patients/${patientId}`, { scroll: false });
  }

  return (
    <form onSubmit={submit} className="side-form">
      <div className="field-group">
        {!note && visits.length > 0 && (
          <label>
            About
            <select
              value={draft.booking_id ?? ""}
              onChange={(event) => {
                const visit = visits.find((item) => item.id === event.target.value);
                setDraft({
                  ...draft,
                  booking_id: visit?.id ?? null,
                  visit_date: visit?.day ?? draft.visit_date,
                });
              }}
            >
              <option value="">No booked visit</option>
              {visits.map((visit) => (
                <option key={visit.id} value={visit.id}>
                  {visit.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Date
          <input
            type="date"
            value={draft.visit_date}
            required
            onChange={(event) => setDraft({ ...draft, visit_date: event.target.value })}
          />
        </label>
      </div>
      <Groups
        groups={noteGroups}
        values={draft.content}
        onChange={(content) => setDraft({ ...draft, content })}
      />
      <span className="confirm">
        <button type="submit" className="button small" disabled={busy || !dirty}>
          Save note
        </button>
        {note && (
          <button type="button" className="button secondary small" onClick={onDone}>
            Close
          </button>
        )}
      </span>
      <Status message={message} />
    </form>
  );
}

/** Edit and strike out, under a note. */
export function NoteTools(props: NoteProps & { note: NonNullable<NoteProps["note"]> }) {
  const { busy, message, save } = useSave();
  const [open, setOpen] = useState<"edit" | "strike" | null>(null);
  if (open === "edit") return <NoteForm {...props} onDone={() => setOpen(null)} />;
  if (open === "strike")
    return (
      <form
        className="side-form"
        onSubmit={(event) => {
          event.preventDefault();
          const reason = String(new FormData(event.currentTarget).get("reason"));
          save(() => strikeNote(props.userId, props.note.id, reason), problem);
        }}
      >
        <label>
          Why is this note wrong?
          <input name="reason" maxLength={300} required />
        </label>
        <p className="muted">It stays in the file, crossed out. This can’t be undone</p>
        <span className="confirm">
          <button type="submit" className="button danger small" disabled={busy}>
            Strike out
          </button>
          <button type="button" className="button secondary small" onClick={() => setOpen(null)}>
            Keep
          </button>
        </span>
        <Status message={message} />
      </form>
    );
  return (
    <span className="confirm no-print">
      <button type="button" className="text-button" onClick={() => setOpen("edit")}>
        Edit note
      </button>
      <button type="button" className="text-button" onClick={() => setOpen("strike")}>
        Strike out
      </button>
    </span>
  );
}

export function FileTools({ userId, patientId, archived }: { userId: string; patientId: string; archived: boolean }) {
  const router = useRouter();
  const { busy, message, save } = useSave();
  return (
    <section className="panel no-print">
      <h2>This file</h2>
      <span className="confirm">
        <button type="button" className="button secondary small" onClick={() => window.print()}>
          Print
        </button>
        <button
          type="button"
          className="button secondary small"
          disabled={busy}
          onClick={() =>
            save(
              () => setArchived(userId, patientId, !archived),
              (result) => (result.ok ? (archived ? "Back in the list" : "Archived") : problem(result)),
            )
          }
        >
          {archived ? "Take out of archive" : "Archive"}
        </button>
      </span>
      <details>
        <summary>Two files for one person?</summary>
        <form
          className="side-form"
          onSubmit={async (event) => {
            event.preventDefault();
            const file = String(new FormData(event.currentTarget).get("file"));
            const result = await save(() => mergeInto(userId, patientId, file), problem);
            if (result?.ok) router.push(`/admin/patients/${result.id}`);
          }}
        >
          <p className="muted">
            Moves all bookings and notes into the other file and archives this one. Details of this file are
            not copied, and it can’t be undone
          </p>
          <label>
            File number to keep
            <input name="file" placeholder="P-0012" maxLength={12} required />
          </label>
          <button type="submit" className="button danger small" disabled={busy}>
            Merge into that file
          </button>
        </form>
      </details>
      <Status message={message} />
    </section>
  );
}

/** Form values of a saved file, with empty ones for fields added since. */
export const toValues = (saved: unknown): PatientValues => patientSchema.parse(saved);
