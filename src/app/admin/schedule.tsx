"use client";

import { useEffect, useState } from "react";

import { authClient } from "@/auth/client";
import { readNumber } from "@/lib/site";
import type { ScheduleRow } from "@/lib/staff";

import { LiveNotices, LiveStatus, VisitList } from "./schedule-parts";
import { type ScheduleProps, useSchedule } from "./use-schedule";

type Summary = { today: number; week: number };

/** Calls the `summary` Neon Function directly, with the user's short-lived JWT. */
async function fetchSummary(url: string, signal: AbortSignal): Promise<Summary> {
  const { data } = await authClient.token();
  if (!data?.token) throw new Error("No token");
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${data.token}` },
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw new Error(`Summary failed: ${response.status}`);
  return response.json();
}

function useSummary(rows: readonly ScheduleRow[], url: string) {
  const [summary, setSummary] = useState<Summary | "failed" | null>(null);
  // Recount whenever the live schedule changes.
  useEffect(() => {
    const controller = new AbortController();
    const show = (value: Summary | "failed") => {
      if (!controller.signal.aborted) setSummary(value);
    };
    fetchSummary(url, controller.signal).then(show, () => show("failed"));
    return () => controller.abort();
  }, [rows, url]);
  return summary;
}

type Props = ScheduleProps & { summaryUrl: string; search: string };

/** Every upcoming visit, live. */
export function Schedule({ summaryUrl, search, ...props }: Props) {
  const { rows, status, notice, cancel } = useSchedule(props);
  const summary = useSummary(rows, summaryUrl);

  const wanted = search.toLowerCase();
  const number = readNumber(search);
  const matching = rows.filter(
    (row) =>
      [row.name, row.email, row.phone].some((value) => value.toLowerCase().includes(wanted)) ||
      row.number === number,
  );

  return (
    <>
      <div className="schedule-head">
        <p data-testid="summary">
          {summary === null && "Counting visits"}
          {summary === "failed" && "Visit counts are unavailable right now"}
          {summary && summary !== "failed" && `${summary.today} today, ${summary.week} in the next 7 days`}
        </p>
        <LiveStatus status={status} />
      </div>
      <LiveNotices status={status} notice={notice} />
      <VisitList
        rows={matching}
        onCancel={cancel}
        empty={
          search ? `No upcoming visits match “${search}”` : "No upcoming visits. New bookings appear here live"
        }
      />
    </>
  );
}
