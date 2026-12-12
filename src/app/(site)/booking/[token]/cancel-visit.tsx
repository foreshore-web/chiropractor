"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { cancelVisit } from "../../book/actions";
import { ReasonFields, readReason } from "../../book/reason-fields";

export function CancelVisit({ token }: { token: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "confirm" | "pending" | "failed">("idle");

  async function cancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = readReason(new FormData(event.currentTarget));
    setState("pending");
    try {
      await cancelVisit(token, reason);
      // Shows the visit as cancelled, or the phone number if it just became too late.
      router.refresh();
      setState("idle");
    } catch {
      setState("failed");
    }
  }

  if (state === "idle")
    return (
      <button type="button" className="button secondary" onClick={() => setState("confirm")}>
        Cancel visit
      </button>
    );
  return (
    <form className="panel cancel-form" onSubmit={cancel}>
      <h2>Cancel this visit?</h2>
      <ReasonFields label="Why are you cancelling?" />
      {state === "failed" && (
        <p role="alert" className="notice">
          That didn’t work. Try again.
        </p>
      )}
      <div className="actions">
        <button type="submit" className="button danger" disabled={state === "pending"}>
          Yes, cancel it
        </button>
        <button type="button" className="button secondary" onClick={() => setState("idle")}>
          Keep visit
        </button>
      </div>
    </form>
  );
}
