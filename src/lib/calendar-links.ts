// Add-to-calendar links and files. Calendars are often shared, so they never hold the booking
// number or the patient's secret link.

export type CalendarEvent = { id: string; title: string; place: string; details: string; start: Date; end: Date };

/** 2026-12-14T13:00:00.000Z -> 20261214T130000Z */
const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");

export const googleLink = ({ title, place, details, start, end }: CalendarEvent) =>
  `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${stamp(start)}/${stamp(end)}`,
    location: place,
    details,
  })}`;

export const outlookLink = ({ title, place, details, start, end }: CalendarEvent) =>
  `https://outlook.live.com/calendar/0/deeplink/compose?${new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: title,
    startdt: start.toISOString(),
    enddt: end.toISOString(),
    location: place,
    body: details,
  })}`;

/** Lines in a calendar file may hold 75 bytes. Longer ones continue on the next line. */
function fold(line: string): string {
  const parts = [""];
  let size = 0;
  for (const char of line) {
    const bytes = new TextEncoder().encode(char).length;
    if (size + bytes > 73) {
      parts.push("");
      size = 0;
    }
    parts[parts.length - 1] += char;
    size += bytes;
  }
  return parts.join("\r\n ");
}

/** An .ics file, for Apple Calendar and every other calendar app. */
export function calendarFile({ id, title, place, details, start, end }: CalendarEvent): string {
  const text = (value: string) => value.replace(/[\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Booking site//EN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${id}`,
    `DTSTAMP:${stamp(new Date())}`,
    // Newer files for the same visit replace older ones.
    `SEQUENCE:${Math.floor(Date.now() / 60_000) % 2_000_000_000}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${text(title)}`,
    `LOCATION:${text(place)}`,
    `DESCRIPTION:${text(details)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
