"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { findBooking } from "../book/actions";

export function FindForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setMessage(null);
    try {
      const token = await findBooking(String(values.get("email")), String(values.get("number")));
      if (token) {
        router.push(`/booking/${token}`);
        return;
      }
      setMessage("No booking matches that email and number. Check both and try again.");
    } catch {
      setMessage("Couldn’t reach the server. Try again.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit}>
      <label>
        Email you booked with
        <input name="email" type="email" autoComplete="email" maxLength={200} required />
      </label>
      <label>
        Booking number
        <input name="number" autoComplete="off" maxLength={30} placeholder="12345-67890" required />
      </label>
      {message && (
        <p role="alert" className="notice">
          {message}
        </p>
      )}
      <button type="submit" className="button" disabled={busy}>
        Find booking
      </button>
    </form>
  );
}
