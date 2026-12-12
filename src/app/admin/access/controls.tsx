"use client";

import { useState } from "react";

import type { Areas } from "@/lib/areas";

import { createInvite, removeStaff, updateStaff } from "../actions";
import { Status, useSave } from "../use-save";
import { AreaPicker } from "./area-picker";

export function Invite({ userId, own }: { userId: string; own: Areas }) {
  const { busy, message, setMessage, save } = useSave();
  const [link, setLink] = useState<string | null>(null);
  const [areas, setAreas] = useState<Areas>(["calendar"]);

  return (
    <section className="panel access-list">
      <h2>Invite someone</h2>
      <p className="muted">
        Choose what they can open, then send them the link. It works once, for 7 days. Anyone who opens it
        gets this access, so send it only to the person you mean
      </p>
      <AreaPicker
        own={own}
        value={areas}
        onChange={(next) => {
          setAreas(next);
          // A link already made keeps the access it was made with.
          setLink(null);
          setMessage(null);
        }}
      />
      <button
        type="button"
        className="button small"
        disabled={busy || areas?.length === 0}
        onClick={async () => {
          const result = await save(
            () => createInvite(userId, areas),
            (outcome) => (outcome.ok ? "Link ready. It is shown only now" : "Couldn’t make a link. Try again."),
          );
          if (result?.ok && result.link) setLink(window.location.origin + result.link);
        }}
      >
        Create invite link
      </button>
      {link && (
        <div className="copy-row">
          <input readOnly value={link} aria-label="Invite link" onFocus={(event) => event.target.select()} />
          <button
            type="button"
            className="button secondary small"
            onClick={() =>
              navigator.clipboard.writeText(link).then(
                () => setMessage({ text: "Copied", bad: false }),
                () => setMessage({ text: "Select the link and copy it yourself.", bad: true }),
              )
            }
          >
            Copy
          </button>
        </div>
      )}
      <Status message={message} />
    </section>
  );
}

type PersonProps = { userId: string; own: Areas; person: { id: string; name: string; areas: Areas } };

/** Buttons that open the access editor or the removal question under a person. */
export function ManagePerson({ userId, own, person }: PersonProps) {
  const { busy, message, save } = useSave();
  const [open, setOpen] = useState<"edit" | "remove" | null>(null);
  const [areas, setAreas] = useState(person.areas);

  if (open === "remove")
    return (
      <span className="confirm">
        <button
          type="button"
          className="button danger small"
          disabled={busy}
          onClick={() =>
            save(
              () => removeStaff(userId, person.id),
              (result) => (result.ok ? "" : "Couldn’t remove access. Try again."),
            )
          }
        >
          Yes, remove
        </button>
        <button type="button" className="button secondary small" onClick={() => setOpen(null)}>
          Keep
        </button>
        <Status message={message} />
      </span>
    );
  if (open === "edit")
    return (
      <div className="panel edit-access">
        <AreaPicker own={own} value={areas} onChange={setAreas} />
        <span className="confirm">
          <button
            type="button"
            className="button small"
            disabled={busy || areas?.length === 0}
            onClick={async () => {
              const result = await save(
                () => updateStaff(userId, person.id, areas),
                (outcome) => (outcome.ok ? "" : "Couldn’t save the access. Try again."),
              );
              if (result?.ok) setOpen(null);
            }}
          >
            Save access
          </button>
          <button
            type="button"
            className="button secondary small"
            onClick={() => {
              setAreas(person.areas);
              setOpen(null);
            }}
          >
            Close
          </button>
        </span>
        <Status message={message} />
      </div>
    );
  return (
    <span className="confirm">
      <button type="button" className="button secondary small" onClick={() => setOpen("edit")}>
        Change access<span className="sr-only"> for {person.name}</span>
      </button>
      <button type="button" className="button secondary small" onClick={() => setOpen("remove")}>
        Remove<span className="sr-only"> access for {person.name}</span>
      </button>
    </span>
  );
}
