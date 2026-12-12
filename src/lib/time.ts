/** The clinic is in Halifax. Opening hours and every shown time use this clock. */
export const TIME_ZONE = "America/Halifax";

// All clinic-time logic lives here. Days are YYYY-MM-DD strings in clinic time.

const parts = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function wallClock(date: Date) {
  const p = Object.fromEntries(parts.formatToParts(date).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

export const clinicDay = (date: Date) => wallClock(date).day;
export const clinicMinutes = (date: Date) => wallClock(date).minutes;

/** The instant when the clinic's clock shows `minutes` after midnight on `day`. */
export function clinicInstant(day: string, minutes: number): Date {
  const asUtc = Date.parse(`${day}T00:00:00Z`) + minutes * 60_000;
  const offsetAt = (time: number) => {
    const wall = wallClock(new Date(time));
    return Date.parse(`${wall.day}T00:00:00Z`) + wall.minutes * 60_000 - time;
  };
  // Second pass settles days when the clocks change.
  const guess = asUtc - offsetAt(asUtc);
  return new Date(asUtc - offsetAt(guess));
}

export function addDays(day: string, count: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + count * 86_400_000).toISOString().slice(0, 10);
}

/** First day of the booking week that contains `day`. Weeks are counted from today. */
export function weekStart(today: string, day: string): string {
  const ahead = (Date.parse(day) - Date.parse(today)) / 86_400_000;
  return addDays(today, Math.floor(ahead / 7) * 7);
}

export const weekdayOf = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();

const format = (options: Intl.DateTimeFormatOptions, timeZone: string = TIME_ZONE) => {
  const formatter = new Intl.DateTimeFormat("en-CA", { timeZone, ...options });
  return (date: Date) => formatter.format(date);
};

export const formatTime = format({ hour: "numeric", minute: "2-digit" });
export const formatDate = format({ weekday: "long", month: "long", day: "numeric" });

/** "Dec 11, 2026, 10:50 p.m.", for records. */
export const formatStamp = format({
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const calendarDay = (options: Intl.DateTimeFormatOptions) => {
  const formatter = format(options, "UTC");
  return (day: string) => formatter(new Date(`${day}T00:00:00Z`));
};
export const formatWeekday = calendarDay({ weekday: "short" });
export const formatShortDay = calendarDay({ month: "short", day: "numeric" });
export const formatLongDay = calendarDay({ weekday: "long", month: "long", day: "numeric" });

export const formatFullDay = calendarDay({ month: "long", day: "numeric", year: "numeric" });
export const formatMonth = calendarDay({ month: "long", year: "numeric" });

/** A day from the address bar, or null when it isn't a real one. */
export const readDay = (value: unknown): string | null =>
  typeof value === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
    ? value
    : null;

/** 540 -> "9:00 a.m." */
export const formatMinutes = (minutes: number) =>
  format({ hour: "numeric", minute: "2-digit" }, "UTC")(new Date(minutes * 60_000));

export const toClock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
export const toMinutes = (clock: string) => {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * 60 + minutes;
};

/** Weekday numbers as JavaScript and the database use them, Monday first. */
export const week = [
  [1, "Monday"],
  [2, "Tuesday"],
  [3, "Wednesday"],
  [4, "Thursday"],
  [5, "Friday"],
  [6, "Saturday"],
  [0, "Sunday"],
] as const;
