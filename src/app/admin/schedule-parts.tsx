"use client";

import Link from "next/link";
import { useState } from "react";

import { formatNumber } from "@/lib/site";
import type { ScheduleRow } from "@/lib/staff";
import { clinicDay, formatLongDay, formatStamp, formatTime } from "@/lib/time";

export function LiveStatus({ status }: { status: string }) {
  return (
    <output className="muted" data-testid="status">
      {status === "live" ? "Live" : status === "error" ? "Stopped" : "Connecting"}
    </output>
  );
}

export function LiveNotices({ status, notice }: { status: string; notice: string | null }) {
  return (
    <>
      {status === "error" && (
        <p role="alert" className="notice">
          Live updates stopped.{" "}
          <button type="button" className="text-button" onClick={() => window.location.reload()}>
            Reconnect
          </button>
        </p>
      )}
      {notice && (
        <p role="alert" className="notice">
          {notice}
        </p>
      )}
    </>
  );
}

export function ContactLinks({ row }: { row: Pick<ScheduleRow, "phone" | "email"> }) {
  return (
    <>
      <a href={`tel:${row.phone}`}>{row.phone}</a>
      {row.email && (
        <>
          , <a href={`mailto:${row.email}`}>{row.email}</a>
        </>
      )}
    </>
  );
}

export function CancelButton({ name, onCancel }: { name: string; onCancel: (reason: string) => Promise<void> }) {
  const [state, setState] = useState<"idle" | "confirm" | "busy">("idle");
  const [reason, setReason] = useState("");
  if (state === "idle")
    return (
      <button type="button" className="button secondary small" onClick={() => setState("confirm")}>
        Cancel<span className="sr-only"> visit for {name}</span>
      </button>
    );
  return (
    <span className="confirm">
      <label>
        Reason, kept in the history
        <input value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
      </label>
      <button
        type="button"
        className="button danger small"
        disabled={state === "busy"}
        onClick={async () => {
          setState("busy");
          await onCancel(reason);
          setState("idle");
        }}
      >
        Yes, cancel
      </button>
      <button type="button" className="button secondary small" onClick={() => setState("idle")}>
        Keep
      </button>
    </span>
  );
}

type ListProps = {
  rows: readonly ScheduleRow[];
  empty: string;
  onCancel: (id: string, reason: string) => Promise<void>;
};

/** The patient's answer to "Anything we should know before your visit?" */
export function PatientNote({ note }: { note: string }) {
  return note && <span className="patient-note">{note}</span>;
}

/** Visits grouped by day. */
export function VisitList({ rows, empty, onCancel }: ListProps) {
  if (rows.length === 0) return <p className="muted">{empty}</p>;
  const days = new Map<string, ScheduleRow[]>();
  for (const row of rows) {
    const day = clinicDay(row.starts_at);
    days.set(day, [...(days.get(day) ?? []), row]);
  }
  return [...days].map(([day, visits]) => (
    <section key={day} className="schedule-day">
      <h3>{formatLongDay(day)}</h3>
      <ul className="plain">
        {visits.map((row) => (
          <li key={row.id}>
            <span className="schedule-time" suppressHydrationWarning>
              {formatTime(row.starts_at)}
            </span>
            <span>
              <Link href={`/admin/bookings/${row.id}`}>
                <strong>{row.name}</strong>
              </Link>
              <span className="muted">
                {row.visit_name}, <ContactLinks row={row} />
              </span>
              <span className="muted" suppressHydrationWarning>
                Booking {formatNumber(row.number)}, made {formatStamp(row.created_at)}
              </span>
              <PatientNote note={row.note} />
            </span>
            {row.ends_at > new Date() && (
              <CancelButton name={row.name} onCancel={(reason) => onCancel(row.id, reason)} />
            )}
          </li>
        ))}
      </ul>
    </section>
  ));
}
