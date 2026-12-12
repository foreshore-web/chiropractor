import type { SiteContent } from "./site-schema";

// Small helpers that are safe in the browser. Server code reads the content with getSite().

export type Service = SiteContent["services"]["list"][number];
export type Member = SiteContent["team"]["list"][number];

/** Set to true at launch, once the clinic has approved the site. Until then Google can't list it. */
export const SEARCH_ENGINES = false;

/** FOOTER LINK: put Foreshore web's address between the quotes, such as "https://example.com". */
export const MADE_BY_URL = "";

/** "Free", "$95", or null when prices are hidden or not decided. */
export function formatPrice(price: number | null, showPrices: boolean): string | null {
  if (!showPrices || price === null) return null;
  return price === 0 ? "Free" : `$${Number.isInteger(price) ? price : price.toFixed(2)}`;
}

export const groupServices = (services: Service[]) =>
  [
    { name: "At the clinic", visits: services.filter((item) => item.where === "clinic") },
    { name: "Online or by phone", visits: services.filter((item) => item.where !== "clinic") },
  ].filter((group) => group.visits.length > 0);

export function phoneLink(clinic: SiteContent["clinic"], number: string) {
  const international = number.startsWith("+");
  const digits = number.replace(/\D/g, "");
  return {
    href: `tel:+${international ? "" : clinic.countryCode}${digits}`,
    text: clinic.showCountryCode && !international ? `+${clinic.countryCode} ${number}` : number,
  };
}

export const fullAddress = (clinic: SiteContent["clinic"]) => `${clinic.street}, ${clinic.city}`;

/** What {name}, {service}, {date}, {time} and {number} stand for. */
export type Placeholders = Record<"name" | "service" | "date" | "time" | "number", string>;

export const fillIn = (text: string, values: Placeholders) =>
  text.replace(/\{(name|service|date|time|number)\}/g, (_, key: keyof Placeholders) => values[key]);

/** Where a visit happens, in words. Services removed since then count as at the clinic. */
export const describePlace = (where: Service["where"] | undefined, clinic: SiteContent["clinic"]) =>
  where === "zoom" ? "On Zoom" : where === "phone" ? "By phone" : fullAddress(clinic);

/** Offered when a patient changes or cancels a visit. */
export const changeReasons = [
  "Schedule conflict",
  "Feeling better",
  "Feeling unwell",
  "Found another provider",
  "Cost or insurance",
  "Booked by mistake",
  "Other",
  "Prefer not to say",
] as const;

/** Reminder emails patients can ask for, in hours before the visit. The day before is preset. */
export const reminderChoices = [
  [2, "2 hours before"],
  [24, "1 day before"],
  [48, "2 days before"],
  [168, "1 week before"],
] as const;
export const PRESET_REMINDER = 24;
export const describeReminders = (hours: readonly number[]) =>
  reminderChoices
    .filter(([value]) => hours.includes(value))
    .map(([, label]) => label)
    .join(" and ")
    .toLowerCase();

/** "3F9A20C1B7" is easier to read and type as "3F9A2-0C1B7". */
export const formatNumber = (number: string) => `${number.slice(0, 5)}-${number.slice(5)}`;
/** Undoes formatNumber and forgives lower case, spaces, and letters that look like digits. */
export const readNumber = (typed: string) =>
  typed.toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-F]/g, "");

/** True while a patient may still change or cancel the visit online. */
export const canChange = (start: Date, changeHours: number) =>
  start.getTime() - Date.now() > changeHours * 3_600_000;

/** Announcements to show on `today`, a clinic day. */
export const activeAnnouncements = (list: SiteContent["announcement"]["list"], today: string) =>
  list.filter(
    (item) => item.visible && (!item.from || item.from <= today) && (!item.until || item.until >= today),
  );
