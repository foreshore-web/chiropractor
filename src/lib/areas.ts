// Parts of the admin that access can be given to. Safe in the browser.

export const areaGroups = [
  {
    name: "Clinic",
    areas: [
      { key: "bookings", label: "Bookings", href: "/admin/bookings" },
      { key: "calendar", label: "Calendar", href: "/admin/calendar" },
      { key: "patients", label: "Patient files", href: "/admin/patients" },
      { key: "hours", label: "Opening hours", href: "/admin/hours" },
      { key: "booking", label: "Booking rules", href: "/admin/edit/booking" },
      { key: "confirmation", label: "Confirmation message", href: "/admin/edit/confirmation" },
      { key: "emails", label: "Emails", href: "/admin/edit/emails" },
    ],
  },
  {
    name: "Website",
    areas: [
      { key: "clinic", label: "Clinic details", href: "/admin/edit/clinic" },
      { key: "services", label: "Services and prices", href: "/admin/edit/services" },
      { key: "team", label: "Team", href: "/admin/edit/team" },
      { key: "payment", label: "Payment and insurance", href: "/admin/edit/payment" },
      { key: "pages", label: "Pages and images", href: "/admin/edit/home" },
      { key: "announcement", label: "Announcements", href: "/admin/edit/announcement" },
      { key: "social", label: "Social links", href: "/admin/edit/social" },
      { key: "newsletter", label: "Newsletter", href: "/admin/edit/newsletter" },
      { key: "history", label: "History", href: "/admin/history" },
    ],
  },
  { name: "Admin", areas: [{ key: "access", label: "Access", href: "/admin/access" }] },
] as const;

const allAreas = areaGroups.flatMap((group) => [...group.areas]);
export type Area = (typeof allAreas)[number]["key"];
export const areaKeys = allAreas.map((area) => area.key);

/** null means full access, including areas added later. */
export type Areas = Area[] | null;

export const can = (areas: Areas, area: Area) => areas === null || areas.includes(area);

/** True when someone with `own` may hand out or take away `given`: nobody gives more than they have. */
export const covers = (own: Areas, given: Areas) =>
  own === null || (given !== null && given.every((area) => own.includes(area)));

/** Where someone lands in the admin. */
export const homePage = (areas: Areas) =>
  can(areas, "bookings")
    ? "/admin"
    : (allAreas.find((area) => can(areas, area.key))?.href ?? "/auth/no-access");

export const describeAreas = (areas: Areas) =>
  areas === null
    ? "Full access"
    : allAreas
        .filter((area) => areas.includes(area.key))
        .map((area) => area.label)
        .join(", ");
