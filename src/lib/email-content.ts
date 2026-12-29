import { type CalendarEvent, googleLink, outlookLink } from "./calendar-links";
import { describePlace, fillIn, formatNumber, phoneLink, type Service } from "./site";
import type { SiteContent } from "./site-schema";
import { formatDate, formatTime } from "./time";

// Builds the emails. Safe in the browser: the admin shows a preview with the same code.

export type EmailKind = "booked" | "changed" | "cancelled" | "reminder" | "alert";

export type EmailVisit = {
  id: string;
  number: string;
  name: string;
  visit: string;
  visit_name: string;
  starts_at: Date;
  ends_at: Date;
  /** For changes: the time before. */
  old_starts_at?: Date | null;
  /** For alerts to the clinic: what happened, and whether the patient wrote a note. */
  event?: "booked" | "changed" | "cancelled";
  hasNote?: boolean;
};

type Input = {
  site: SiteContent;
  kind: EmailKind;
  visit: EmailVisit;
  links: { site: string; manage: string; calendar: string; admin: string };
  imageBase: string;
};

export const calendarEvent = (
  site: SiteContent,
  visit: Pick<EmailVisit, "id" | "visit" | "visit_name" | "starts_at" | "ends_at">,
): CalendarEvent => {
  const { clinic, services } = site;
  const service = services.list.find((item) => item.id === visit.visit);
  return {
    id: visit.id,
    title: `${visit.visit_name}, ${clinic.shortName || clinic.name}`,
    place: describePlace(service?.where, clinic),
    details: `To change or cancel, use the link in your confirmation email or call ${phoneLink(clinic, clinic.phones[0].number).text}.`,
    start: visit.starts_at,
    end: visit.ends_at,
  };
};

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`).replace(/\n/g, "<br>");

const alertTitles = {
  booked: "New booking",
  changed: "A patient changed a visit",
  cancelled: "A patient cancelled a visit",
};

/** The same as --accent in globals.css. Emails can't use CSS variables. */
const ACCENT = "#407880";

const button = (href: string, label: string, main = false) =>
  `<a href="${escape(href)}" style="display:inline-block;margin:0 8px 8px 0;padding:12px 20px;border-radius:8px;border:1px solid ${main ? ACCENT : "#cfd6e0"};background:${main ? ACCENT : "#ffffff"};color:${main ? "#ffffff" : "#0e1726"};font-weight:600;text-decoration:none">${escape(label)}</a>`;
const paragraph = (text: string, style = "") => `<p style="margin:0 0 16px;${style}">${escape(text)}</p>`;

export function renderEmail({ site, kind, visit, links, imageBase }: Input) {
  const { booking, clinic, confirmation, emails, services } = site;
  const values = {
    name: visit.name,
    service: visit.visit_name,
    date: formatDate(visit.starts_at),
    time: formatTime(visit.starts_at),
    number: formatNumber(visit.number),
  };
  const phone = phoneLink(clinic, clinic.phones[0].number);
  const where: Service["where"] | undefined = services.list.find((item) => item.id === visit.visit)?.where;
  const event = calendarEvent(site, visit);
  const alert = kind === "alert";
  const coming = kind !== "cancelled" && !alert;

  // Subjects show on locked phones, so the preset ones leave out the kind of visit.
  const subject = alert
    ? `${alertTitles[visit.event ?? "booked"]}: ${values.date}, ${values.time}`
    : fillIn(emails[`${kind}Subject`], values);
  const intro = alert ? `${alertTitles[visit.event ?? "booked"]}.` : fillIn(emails[`${kind}Text`], values);

  const facts: [string, string][] = [
    ["When", `${values.date}, ${values.time}`],
    ...(visit.old_starts_at
      ? [["Was", `${formatDate(visit.old_starts_at)}, ${formatTime(visit.old_starts_at)}`] as [string, string]]
      : []),
    ["Visit", visit.visit_name],
    ...(alert ? [["Patient", visit.name] as [string, string]] : [["Where", event.place] as [string, string]]),
    ["Booking number", values.number],
  ];

  const body: string[] = [paragraph(intro)];
  const plain: string[] = [intro, facts.map(([label, value]) => `${label}: ${value}`).join("\n")];
  body.push(
    `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;border-left:2px solid ${ACCENT}">${facts
      .map(
        ([label, value]) =>
          `<tr><td style="padding:4px 16px;color:#5f6b80;vertical-align:top;white-space:nowrap">${escape(label)}</td><td style="padding:4px 0"><strong>${escape(value)}</strong></td></tr>`,
      )
      .join("")}</table>`,
  );

  if (alert) {
    if (visit.hasNote) {
      body.push(paragraph("The patient left a note for you. Read it in the admin."));
      plain.push("The patient left a note for you. Read it in the admin.");
    }
    body.push(`<p style="margin:0">${button(links.admin, "Open the booking", true)}</p>`);
    plain.push(`Open the booking: ${links.admin}`);
  }

  if (coming) {
    const calendars = [
      ["Google Calendar", googleLink(event)],
      ["Outlook", outlookLink(event)],
      ["Apple or other calendar", links.calendar],
    ];
    const rule =
      booking.changeHours > 0
        ? `You can change or cancel online until ${booking.changeHours} hours before your visit. After that, call ${phone.text}.`
        : `You can change or cancel online until your visit starts.`;
    body.push(`<p style="margin:0 0 8px">${button(links.manage, "View, change or cancel", true)}</p>`);
    body.push(paragraph(rule, "color:#5f6b80;font-size:14px"));
    body.push(`<p style="margin:0 0 8px"><strong>Add to your calendar</strong></p>`);
    body.push(`<p style="margin:0 0 16px">${calendars.map(([label, href]) => button(href, label)).join("")}</p>`);
    if (where === "clinic" || !where) {
      body.push(`<p style="margin:0 0 16px"><a href="${escape(clinic.mapUrl)}" style="color:#0e1726">Get directions</a></p>`);
      plain.push(`Directions: ${clinic.mapUrl}`);
    }
    plain.push(`View, change or cancel: ${links.manage}`, rule);
    plain.push(`Add to your calendar\n${calendars.map(([label, href]) => `${label}: ${href}`).join("\n")}`);
  }

  if (kind === "booked")
    // Embeds can't run in email, so the message's other blocks are shown without them.
    for (const block of confirmation.blocks) {
      if (block.kind === "text") {
        body.push(paragraph(fillIn(block.text, values)));
        plain.push(fillIn(block.text, values));
      } else if (block.kind === "button") {
        body.push(`<p style="margin:0 0 16px">${button(block.url, fillIn(block.text, values))}</p>`);
        plain.push(`${fillIn(block.text, values)}: ${block.url}`);
      } else if (block.kind === "image" && block.image)
        body.push(
          `<p style="margin:0 0 16px"><img src="${escape(imageBase + block.image)}" alt="${escape(block.alt)}" style="display:block;max-width:100%;border-radius:8px"></p>`,
        );
    }

  if (kind === "cancelled") {
    body.push(`<p style="margin:0">${button(`${links.site}/book`, "Book another visit", true)}</p>`);
    plain.push(`Book another visit: ${links.site}/book`);
  }

  const contact = `${clinic.name}\n${event.place === "On Zoom" || event.place === "By phone" ? "" : `${event.place}\n`}${phone.text}`;
  const footer = [contact, !alert && emails.footer].filter(Boolean).join("\n\n");
  plain.push(footer);
  const logo = clinic.logo
    ? `<img src="${escape(imageBase + clinic.logo)}" alt="${escape(clinic.shortName || clinic.name)}" height="40" style="display:block;height:40px">`
    : `<strong style="font-size:18px">${escape(clinic.shortName || clinic.name)}</strong>`;

  return {
    subject: subject.replace(/\s+/g, " "),
    text: plain.join("\n\n"),
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(subject)}</title></head><body style="margin:0;background:#f5f7fa;color:#0e1726;font:16px/24px -apple-system,'Segoe UI',Roboto,Arial,sans-serif"><div style="max-width:600px;margin:0 auto;padding:24px 16px"><div style="padding:0 8px 16px">${logo}</div><div style="padding:24px;border:1px solid #dfe4ec;border-radius:12px;background:#ffffff">${body.join("")}</div><div style="padding:16px 8px;color:#5f6b80;font-size:14px;line-height:20px">${escape(footer)}</div></div></body></html>`,
  };
}
