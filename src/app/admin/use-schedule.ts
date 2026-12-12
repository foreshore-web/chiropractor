"use client";

import type { SealedLiveQuery } from "@neon/realtime/client";
import { useLiveQuery } from "@neon/realtime-react";
import { useCallback, useState } from "react";

import { leaveSession, renewOrLeave } from "@/auth/session-lost";
import type { ScheduleRow } from "@/lib/staff";

import { cancelBooking } from "./actions";

export type ScheduleProps = {
  initialRows: ScheduleRow[];
  sealedQuery: SealedLiveQuery<ScheduleRow>;
  userId: string;
  since: string;
};

const SYNC_TIMEOUT_MS = 10_000;

/** Booked visits from `since` on, kept up to date live. Needs a RealtimeRoot above it. */
export function useSchedule({ initialRows, sealedQuery, userId, since }: ScheduleProps) {
  // Keep the first sealed query: a new object would restart the subscription. Renewals must
  // seal the same query, so the start stays fixed with it.
  const [query] = useState(sealedQuery);
  const [from] = useState(since);
  const refreshQuery = useCallback(
    () =>
      renewOrLeave<SealedLiveQuery<ScheduleRow>>(() =>
        fetch("/api/admin/live-query", {
          method: "POST",
          cache: "no-store",
          body: JSON.stringify({ userId, since: from }),
        }),
      ),
    [userId, from],
  );
  const { data, status, utils } = useLiveQuery(query, { initialData: initialRows, refreshQuery });
  const [notice, setNotice] = useState<string | null>(null);

  async function cancel(id: string, reason: string) {
    setNotice(null);
    try {
      const result = await cancelBooking(userId, id, reason);
      if (!result.ok) {
        if (result.reason === "SIGNED_OUT") leaveSession();
        else setNotice("Couldn’t cancel the visit. Try again.");
        return;
      }
      if (result.txid)
        await utils
          .awaitTxId(result.txid, SYNC_TIMEOUT_MS)
          .catch(() => setNotice("Cancelled. The list will catch up when it reconnects."));
    } catch {
      setNotice("Couldn’t cancel the visit. Try again.");
    }
  }

  return { rows: data ?? initialRows, status, notice, cancel };
}
