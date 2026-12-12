"use client";

import { setBookingOpen } from "./actions";
import { Status, useSave } from "./use-save";

export function BookingSwitch({ userId, open }: { userId: string; open: boolean }) {
  const { busy, message, save } = useSave();
  return (
    <section className="panel">
      <h2>{open ? "Online booking is on" : "Online booking is paused"}</h2>
      <p className="muted">
        {open
          ? "Patients can book on the website"
          : "Patients see a message asking them to call. You can still add bookings"}
      </p>
      <button
        type="button"
        className={open ? "button secondary small" : "button small"}
        disabled={busy}
        onClick={() =>
          save(
            () => setBookingOpen(userId, !open),
            (result) => (result.ok ? "" : "Couldn’t change it. Try again."),
          )
        }
      >
        {open ? "Pause online booking" : "Take online bookings again"}
      </button>
      <Status message={message} />
    </section>
  );
}
