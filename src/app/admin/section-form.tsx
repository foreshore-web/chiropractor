"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";

import { ConfirmationMessage } from "@/components/confirmation-message";
import { fillIn } from "@/lib/site";
import type { SectionKey, SiteContent } from "@/lib/site-schema";

import { saveSection } from "./actions";
import { EmailPreview } from "./email-preview";
import { Fields, type Values } from "./fields";
import { type Field, sections } from "./sections";
import { Status, useSave } from "./use-save";

type Props = {
  section: SectionKey;
  initial: Values;
  version: number;
  userId: string;
  imageBase: string;
  /** The whole saved content. Email previews need the clinic's details too. */
  site: SiteContent;
  mailReady: boolean;
};

const sample = {
  name: "Alex",
  service: "Chiropractic treatment",
  date: "Monday, June 1",
  time: "9:00 a.m.",
  number: "12345-67890",
};

/** Turns ["list", 1, "price"] into "Service 2, Price in dollars". */
function whereIs([name, index, ...rest]: (string | number)[], fields: Field[]): string {
  const field = fields.find((item) => item.name === name);
  if (!field) return "";
  if (field.kind !== "list" || typeof index !== "number") return field.label;
  const item = `${field.itemName[0].toUpperCase()}${field.itemName.slice(1)} ${index + 1}`;
  return [item, whereIs(rest, field.fields)].filter(Boolean).join(", ");
}

export function SectionForm({ section, initial, version, userId, imageBase, site, mailReady }: Props) {
  const { fields, view } = sections[section];
  const { busy, message, setMessage, save } = useSave();
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [base, setBase] = useState(version);
  const dirty = values !== saved;

  // Warn before closing the tab with unsaved work.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    // Typing may continue while the save runs, so remember exactly what was sent.
    const sent = values;
    const result = await save(
      () => saveSection(userId, section, sent, base),
      (outcome) => {
        if (outcome.ok) return "Saved. The website is updated";
        if (outcome.reason === "CHANGED")
          return "Someone else changed this while you were editing. Reload to see their version.";
        return [whereIs(outcome.path ?? [], fields), outcome.message ?? "Check the form"]
          .filter(Boolean)
          .join(": ");
      },
    );
    if (!result?.ok) return;
    setBase(result.version!);
    setSaved(sent);
  }

  const form = (
    <form
      onSubmit={submit}
      // The browser can't point at a missing field inside a folded item, so unfold it.
      onInvalidCapture={(event) =>
        (event.target as HTMLElement).closest("details")?.setAttribute("open", "")
      }
      className="edit-form"
    >
      <Fields
        fields={fields}
        values={values}
        imageBase={imageBase}
        onChange={(next) => {
          setValues(next);
          setMessage(null);
        }}
      />
      <div className="save-bar">
        <button type="submit" className="button small" disabled={busy || !dirty}>
          {busy ? "Saving" : "Save"}
        </button>
        <Link href={view} target="_blank" className="button secondary small">
          View page
        </Link>
        <Status message={message ?? (dirty ? { text: "Not saved yet", bad: false } : null)} />
      </div>
    </form>
  );
  if (section === "emails")
    return (
      <div className="with-preview">
        {form}
        <EmailPreview
          site={{ ...site, emails: values as SiteContent["emails"] }}
          imageBase={imageBase}
          userId={userId}
          mailReady={mailReady}
          dirty={dirty}
        />
      </div>
    );
  if (section !== "confirmation") return form;

  const confirmation = values as SiteContent["confirmation"];
  return (
    <div className="with-preview">
      {form}
      <section aria-label="Preview" className="preview">
        <p className="muted">Preview with a made-up visit</p>
        <h2>{fillIn(confirmation.title, sample)}</h2>
        <ConfirmationMessage confirmation={confirmation} values={sample} imageBase={imageBase} />
        {confirmation.blocks.length === 0 && <p className="muted">Add a block to start your message</p>}
      </section>
    </div>
  );
}
