"use client";

import { useState } from "react";

import { type EmailKind, renderEmail } from "@/lib/email-content";
import type { SiteContent } from "@/lib/site-schema";

import { sendTestEmail } from "./actions";
import { Status, useSave } from "./use-save";

const kinds: [EmailKind, string][] = [
  ["booked", "Booked"],
  ["reminder", "Reminder"],
  ["changed", "Changed"],
  ["cancelled", "Cancelled"],
];
const links = { site: "#", manage: "#", calendar: "#", admin: "#" };

type Props = {
  site: SiteContent;
  imageBase: string;
  userId: string;
  mailReady: boolean;
  dirty: boolean;
};

export function EmailPreview({ site, imageBase, userId, mailReady, dirty }: Props) {
  const [kind, setKind] = useState<EmailKind>("booked");
  const { busy, message, save } = useSave();
  const [service] = site.services.list;
  const start = new Date("2027-06-07T13:00:00Z");
  const { subject, html } = renderEmail({
    site,
    kind,
    imageBase,
    links,
    visit: {
      id: "sample",
      number: "1234567890",
      name: "Alex",
      visit: service.id,
      visit_name: service.name,
      starts_at: start,
      ends_at: new Date(start.getTime() + service.minutes * 60_000),
      old_starts_at: kind === "changed" ? new Date("2027-06-04T14:30:00Z") : null,
    },
  });

  return (
    <section aria-label="Preview" className="preview">
      {!mailReady && (
        <p className="notice">
          Email sending isn’t set up yet, so nothing goes out. The README explains which settings to add.
        </p>
      )}
      <div className="switch" role="group" aria-label="Email to preview">
        {kinds.map(([key, label]) => (
          <button key={key} type="button" aria-pressed={kind === key} onClick={() => setKind(key)}>
            {label}
          </button>
        ))}
      </div>
      <p suppressHydrationWarning>
        <span className="muted">Subject</span>
        <br />
        <strong>{subject}</strong>
      </p>
      {/* No permissions: the preview shows the email but can't run or open anything. */}
      <iframe title="Email preview" srcDoc={html} sandbox="" className="email-preview" suppressHydrationWarning />
      <button
        type="button"
        className="button secondary small"
        disabled={busy || dirty || !mailReady}
        onClick={() =>
          save(
            () => sendTestEmail(userId),
            (result) => (result.ok ? "Sent to your own address" : (result.message ?? "Couldn’t send it.")),
          )
        }
      >
        {dirty ? "Save first to send a test" : "Send me a test"}
      </button>
      <Status message={message} />
    </section>
  );
}
