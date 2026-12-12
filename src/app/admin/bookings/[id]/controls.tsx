"use client";

import { cancelBooking } from "../../actions";
import { moveBookingToFile } from "../../patients/actions";
import { CancelButton } from "../../schedule-parts";
import { Status, useSave } from "../../use-save";

export function CancelHere({ userId, id, name }: { userId: string; id: string; name: string }) {
  const { message, save } = useSave();
  return (
    <section className="panel">
      <h2>Cancel visit</h2>
      <CancelButton
        name={name}
        onCancel={async (reason) => {
          await save(
            () => cancelBooking(userId, id, reason),
            (result) => (result.ok ? "Cancelled" : "Couldn’t cancel the visit. Try again."),
          );
        }}
      />
      <Status message={message} />
    </section>
  );
}

/** For when the booking landed in the wrong file, such as a parent booking for a child. */
export function MoveToFile({ userId, bookingId }: { userId: string; bookingId: string }) {
  const { busy, message, save } = useSave();
  return (
    <details>
      <summary>Wrong person?</summary>
      <form
        className="side-form"
        onSubmit={(event) => {
          event.preventDefault();
          const file = String(new FormData(event.currentTarget).get("file"));
          save(
            () => moveBookingToFile(userId, bookingId, file),
            (result) => (result.ok ? "Moved" : (result.message ?? "Couldn’t move it. Try again.")),
          );
        }}
      >
        <label>
          Move this booking to file number
          <input name="file" placeholder="P-0012" maxLength={12} required />
        </label>
        <button type="submit" className="button secondary small" disabled={busy}>
          Move
        </button>
        <Status message={message} />
      </form>
    </details>
  );
}
