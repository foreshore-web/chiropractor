"use client";

import { removeSignup } from "../../actions";
import { Status, useSave } from "../../use-save";

type Props = { userId: string; signups: { email: string; date: string }[] };

/** Newsletter sign-ups. Sending comes later, so for now they can be copied or removed. */
export function Signups({ userId, signups }: Props) {
  const { busy, message, setMessage, save } = useSave();
  return (
    <section className="panel access-list">
      <h2>
        {signups.length} {signups.length === 1 ? "sign-up" : "sign-ups"}
      </h2>
      <p className="muted">Sending newsletters from here comes later. Until then you can copy the addresses</p>
      {signups.length > 0 && (
        <button
          type="button"
          className="button secondary small"
          onClick={() =>
            navigator.clipboard.writeText(signups.map((item) => item.email).join("\n")).then(
              () => setMessage({ text: "Copied", bad: false }),
              () => setMessage({ text: "Couldn’t copy. Try another browser.", bad: true }),
            )
          }
        >
          Copy all addresses
        </button>
      )}
      <ul className="plain block-list">
        {signups.map(({ email, date }) => (
          <li key={email}>
            <span>
              {email}
              <span className="muted">{date}</span>
            </span>
            <button
              type="button"
              className="text-button"
              disabled={busy}
              onClick={() =>
                save(
                  () => removeSignup(userId, email),
                  (result) => (result.ok ? "Removed" : "Couldn’t remove it. Try again."),
                )
              }
            >
              Remove<span className="sr-only"> {email}</span>
            </button>
          </li>
        ))}
      </ul>
      <Status message={message} />
    </section>
  );
}
