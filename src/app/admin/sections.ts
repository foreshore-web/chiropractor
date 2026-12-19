import type { Area } from "@/lib/areas";
import { activeAnnouncements } from "@/lib/site";
import type { SectionKey, SiteContent } from "@/lib/site-schema";
import { clinicDay } from "@/lib/time";

// Describes the edit form for each section of the website content.

type Options = readonly (readonly [value: string, label: string])[];

export type Field = {
  name: string;
  label: string;
  hint?: string;
  /** Show the field only while another one in the same form has one of these values. */
  when?: { field: string; is: readonly string[] };
} & (
  | { kind: "text" | "email" | "url" | "tel"; optional?: boolean }
  | { kind: "area"; rows?: number; optional?: boolean }
  | { kind: "number"; min: number; max: number; unit: string }
  | { kind: "price" }
  | { kind: "date" }
  | { kind: "toggle" | "image" }
  | { kind: "select" | "checks"; options: Options }
  | {
      kind: "list";
      itemName: string;
      fields: Field[];
      blank: Record<string, unknown>;
      /** Items with an id fold away and keep their place when moved. */
      withId?: boolean;
      /** Short note next to a folded item's name. Items with `visible` off say (hidden) by default. */
      status?: (item: Record<string, unknown>) => string;
    }
);

export type Section = {
  title: string;
  description: string;
  /** Page of the website that shows it. */
  view: string;
  fields: Field[];
};

const pairList = (name: string, label: string, itemName: string): Field => ({
  name,
  label,
  kind: "list",
  itemName,
  blank: { title: "", text: "" },
  fields: [
    { name: "title", label: "Title", kind: "text" },
    { name: "text", label: "Text", kind: "text" },
  ],
});
const title: Field = { name: "title", label: "Heading", kind: "text" };
const lead: Field = { name: "lead", label: "Introduction", kind: "area", optional: true };

export const sections: Record<SectionKey, Section> = {
  clinic: {
    title: "Clinic details",
    description: "Name, logo, address and how to reach you",
    view: "/contact",
    fields: [
      { name: "name", label: "Full clinic name", kind: "text" },
      { name: "shortName", label: "Short name", kind: "text", optional: true, hint: "Shown next to the logo. Leave empty to show the logo alone" },
      { name: "logo", label: "Logo", kind: "image", hint: "Without one, the drawn mark is used" },
      { name: "street", label: "Street address", kind: "text" },
      { name: "city", label: "City", kind: "text" },
      { name: "mapUrl", label: "Directions link", kind: "url", hint: "Opens from Get directions" },
      { name: "gstNumber", label: "GST/HST number", kind: "text", optional: true },
      { name: "licenceNumber", label: "Licence number", kind: "text", optional: true },
      { name: "showNumbers", label: "Show these numbers in the footer too", kind: "toggle" },
      {
        name: "details",
        label: "Your own sections",
        hint: "Anything else patients should know, such as parking. Shown on the Contact page",
        kind: "list",
        itemName: "section",
        blank: { title: "", text: "" },
        fields: [
          { name: "title", label: "Title", kind: "text" },
          { name: "text", label: "Text", kind: "area" },
        ],
      },
      { name: "countryCode", label: "Country code", kind: "text", hint: "Digits only. Canada is 1" },
      { name: "showCountryCode", label: "Show the country code in phone numbers", kind: "toggle" },
      {
        name: "phones",
        label: "Phone numbers",
        hint: "The first one is the main number",
        kind: "list",
        itemName: "phone number",
        blank: { label: "", number: "" },
        fields: [
          { name: "number", label: "Number", kind: "tel" },
          { name: "label", label: "Label", kind: "text", optional: true },
        ],
      },
      {
        name: "emails",
        label: "Email addresses",
        hint: "The first one is the main address",
        kind: "list",
        itemName: "email",
        blank: { label: "", address: "" },
        fields: [
          { name: "address", label: "Address", kind: "email" },
          { name: "label", label: "Label", kind: "text", optional: true },
        ],
      },
    ],
  },
  services: {
    title: "Services and prices",
    description: "What patients can book, how long it takes and what it costs",
    view: "/services",
    fields: [
      { name: "showPrices", label: "Show prices on the website", kind: "toggle" },
      {
        name: "list",
        label: "Services",
        kind: "list",
        itemName: "service",
        withId: true,
        blank: { name: "", summary: "", minutes: 30, where: "clinic", price: null, visible: true },
        fields: [
          { name: "name", label: "Name", kind: "text" },
          { name: "summary", label: "Description", kind: "text", optional: true },
          { name: "minutes", label: "Length", kind: "number", min: 5, max: 480, unit: "minutes" },
          { name: "price", label: "Price in dollars", kind: "price", hint: "0 is free. Empty is not decided" },
          {
            name: "where",
            label: "Where",
            kind: "select",
            options: [
              ["clinic", "At the clinic"],
              ["zoom", "On Zoom"],
              ["phone", "By phone"],
            ],
          },
          { name: "visible", label: "Show and allow online booking", kind: "toggle" },
        ],
      },
    ],
  },
  team: {
    title: "Team",
    description: "The people on the Team page. The first one is also on the home page",
    view: "/team",
    fields: [
      {
        name: "list",
        label: "Team members",
        kind: "list",
        itemName: "team member",
        withId: true,
        blank: { name: "", title: "", bio: "", photo: null, credentials: [], visible: true },
        fields: [
          { name: "name", label: "Name", kind: "text" },
          { name: "title", label: "Role", kind: "text", optional: true },
          { name: "photo", label: "Photo", kind: "image", hint: "Portrait shape works best" },
          { name: "bio", label: "About", kind: "area", rows: 5, optional: true },
          pairList("credentials", "Credentials", "credential"),
          { name: "visible", label: "Show on the website", kind: "toggle" },
        ],
      },
    ],
  },
  payment: {
    title: "Payment and insurance",
    description: "Payment methods and direct billing",
    view: "/payment",
    fields: [
      {
        name: "methods",
        label: "Payment methods you accept",
        kind: "checks",
        options: [
          ["visa", "Visa"],
          ["mastercard", "Mastercard"],
          ["amex", "American Express"],
          ["debit", "Debit"],
          ["cash", "Cash"],
        ],
      },
      title,
      lead,
      { name: "payTitle", label: "Ways to pay, heading", kind: "text" },
      { name: "payText", label: "Ways to pay, text", kind: "area", optional: true },
      { name: "directBilling", label: "We bill insurance companies directly", kind: "toggle" },
      { name: "insuranceTitle", label: "Insurance, heading", kind: "text" },
      { name: "insuranceText", label: "Insurance, text", kind: "area" },
      { name: "conditions", label: "Conditions", kind: "area", rows: 4 },
      { name: "bringTitle", label: "What to bring, heading", kind: "text", optional: true },
      {
        name: "bring",
        label: "What to bring",
        kind: "list",
        itemName: "item",
        blank: { text: "" },
        fields: [{ name: "text", label: "Item", kind: "text" }],
      },
    ],
  },
  social: {
    title: "Social links",
    description: "Shown at the bottom of every page",
    view: "/",
    fields: [
      { name: "asIcons", label: "Show as icons instead of names", kind: "toggle" },
      {
        name: "list",
        label: "Links",
        kind: "list",
        itemName: "link",
        blank: { platform: "instagram", url: "" },
        fields: [
          {
            name: "platform",
            label: "Platform",
            kind: "select",
            options: [
              ["facebook", "Facebook"],
              ["instagram", "Instagram"],
              ["x", "X"],
              ["tiktok", "TikTok"],
              ["youtube", "YouTube"],
              ["linkedin", "LinkedIn"],
              ["website", "Other website"],
            ],
          },
          { name: "url", label: "Address", kind: "url" },
        ],
      },
    ],
  },
  announcement: {
    title: "Announcements",
    description: "Short messages at the top of every page. Schedule as many as you like",
    view: "/",
    fields: [
      {
        name: "list",
        label: "Announcements",
        kind: "list",
        itemName: "announcement",
        withId: true,
        blank: { text: "", from: "", until: "", visible: true },
        status: (item) => {
          const announcement = item as SiteContent["announcement"]["list"][number];
          const today = clinicDay(new Date());
          if (!announcement.visible) return "off";
          if (activeAnnouncements([announcement], today).length > 0) return "showing now";
          return announcement.from > today ? "scheduled" : "ended";
        },
        fields: [
          { name: "text", label: "Message", kind: "text" },
          { name: "from", label: "First day", kind: "date", hint: "Empty starts right away" },
          { name: "until", label: "Last day", kind: "date", hint: "Empty keeps it up" },
          { name: "visible", label: "On", kind: "toggle" },
        ],
      },
    ],
  },
  newsletter: {
    title: "Newsletter",
    description: "Sign-up form on the home page, above the closing line",
    view: "/",
    fields: [
      { name: "show", label: "Show the sign-up form on the website", kind: "toggle" },
      { name: "title", label: "Heading", kind: "text" },
      { name: "text", label: "Text", kind: "area", optional: true },
      { name: "buttonLabel", label: "Button", kind: "text" },
      {
        name: "consent",
        label: "Consent note",
        kind: "area",
        hint: "Canada’s anti-spam law asks for clear consent before you send newsletters",
      },
      { name: "thanks", label: "After signing up", kind: "text" },
    ],
  },
  confirmation: {
    title: "Confirmation message",
    description:
      "What patients see after booking. In texts, {name}, {service}, {date}, {time} and {number} are filled in",
    view: "/book",
    fields: [
      { name: "title", label: "Heading", kind: "text" },
      {
        name: "background",
        label: "Background",
        kind: "select",
        options: [
          ["plain", "None"],
          ["card", "White card"],
          ["navy", "Navy"],
          ["orange", "Orange"],
        ],
      },
      {
        name: "align",
        label: "Alignment",
        kind: "select",
        options: [
          ["left", "Left"],
          ["center", "Centred"],
        ],
      },
      {
        name: "blocks",
        label: "Message",
        hint: "Build it from blocks, in any order",
        kind: "list",
        itemName: "block",
        withId: true,
        blank: { kind: "text", text: "", url: "", image: null, alt: "", embed: "", height: 320 },
        status: (item) => String(item.kind),
        fields: [
          {
            name: "kind",
            label: "Kind",
            kind: "select",
            options: [
              ["text", "Text"],
              ["button", "Link button"],
              ["image", "Image"],
              ["embed", "Embed code"],
            ],
          },
          { name: "text", label: "Text", kind: "area", when: { field: "kind", is: ["text", "button"] } },
          { name: "url", label: "Link address", kind: "url", when: { field: "kind", is: ["button"] } },
          { name: "image", label: "Image", kind: "image", when: { field: "kind", is: ["image"] } },
          {
            name: "embed",
            label: "Embed code",
            hint: "Paste the code from YouTube, Google Maps or another service",
            kind: "area",
            rows: 5,
            when: { field: "kind", is: ["embed"] },
          },
          {
            name: "height",
            label: "Height",
            kind: "number",
            min: 80,
            max: 1200,
            unit: "pixels",
            when: { field: "kind", is: ["embed"] },
          },
          {
            name: "alt",
            label: "Description",
            hint: "Read aloud to blind visitors",
            kind: "text",
            optional: true,
            when: { field: "kind", is: ["image", "embed"] },
          },
        ],
      },
    ],
  },
  emails: {
    title: "Emails",
    description:
      "What patients get by email. In texts, {name}, {service}, {date}, {time} and {number} are filled in",
    view: "/book",
    fields: [
      {
        name: "alertsTo",
        label: "Tell the clinic about online bookings",
        hint: "This address gets an email when a patient books, changes or cancels. Empty sends none",
        kind: "email",
        optional: true,
      },
      { name: "bookedSubject", label: "Booked, subject", kind: "text" },
      {
        name: "bookedText",
        label: "Booked, text",
        hint: "Texts, links and images from Confirmation message are added below the details",
        kind: "area",
      },
      { name: "reminderSubject", label: "Reminder, subject", kind: "text" },
      { name: "reminderText", label: "Reminder, text", kind: "area" },
      { name: "changedSubject", label: "Changed, subject", kind: "text" },
      { name: "changedText", label: "Changed, text", kind: "area" },
      { name: "cancelledSubject", label: "Cancelled, subject", kind: "text" },
      { name: "cancelledText", label: "Cancelled, text", kind: "area" },
      {
        name: "footer",
        label: "Extra text at the bottom of every email",
        kind: "area",
        optional: true,
      },
    ],
  },
  home: {
    title: "Home page",
    description: "Text and main image",
    view: "/",
    fields: [
      title,
      lead,
      { name: "heroImage", label: "Main image", kind: "image", hint: "Wide shape works best" },
      {
        name: "heroAlt",
        label: "Image description",
        kind: "text",
        optional: true,
        hint: "Read aloud to blind visitors",
      },
      { name: "focusTitle", label: "Focus areas, heading", kind: "text" },
      pairList("focus", "Focus areas", "focus area"),
      { name: "stepsTitle", label: "Steps, heading", kind: "text" },
      pairList("steps", "Steps", "step"),
      { name: "closingTitle", label: "Closing heading", kind: "text" },
    ],
  },
  servicesPage: {
    title: "Services page",
    description: "Text around the list of services",
    view: "/services",
    fields: [
      title,
      lead,
      { name: "techniquesTitle", label: "Techniques, heading", kind: "text" },
      pairList("techniques", "Techniques", "technique"),
      { name: "visitsTitle", label: "Visits, heading", kind: "text" },
      { name: "visitsNote", label: "Visits, note", kind: "text", optional: true },
    ],
  },
  teamPage: {
    title: "Team page",
    description: "Text above the team",
    view: "/team",
    fields: [title, lead],
  },
  contactPage: {
    title: "Contact page",
    description: "Text around your address and hours",
    view: "/contact",
    fields: [
      title,
      { name: "hoursTitle", label: "Hours, heading", kind: "text" },
      { name: "hoursNote", label: "Hours, note", kind: "text", optional: true },
      { name: "questionsTitle", label: "Questions, heading", kind: "text" },
      { name: "questionsText", label: "Questions, text", kind: "area", optional: true },
    ],
  },
  bookPage: {
    title: "Booking page",
    description: "Text on the booking page",
    view: "/book",
    fields: [
      title,
      lead,
      { name: "buttonLabel", label: "Booking button", kind: "text", hint: "Used on every page" },
    ],
  },
  search: {
    title: "Search and sharing",
    description: "The site title in browser tabs, and what Google and link previews show",
    view: "/",
    fields: [
      {
        name: "siteName",
        label: "Site title",
        kind: "text",
        hint: "Shown in the browser tab after the name of each page, such as Services | Site title",
      },
      { name: "title", label: "Home page title", kind: "text", hint: "The full title of the home page" },
      { name: "description", label: "Description", kind: "area", optional: true },
    ],
  },
  booking: {
    title: "Booking rules",
    description: "When and how patients can book online",
    view: "/book",
    fields: [
      { name: "open", label: "Take online bookings", kind: "toggle" },
      { name: "pausedMessage", label: "Message while paused", kind: "area" },
      { name: "noticeHours", label: "Minimum notice", kind: "number", min: 0, max: 336, unit: "hours" },
      {
        name: "changeHours",
        label: "Patients can change or cancel online until",
        hint: "After that they are asked to call",
        kind: "number",
        min: 0,
        max: 336,
        unit: "hours before the visit",
      },
      { name: "horizonDays", label: "How far ahead", kind: "number", min: 1, max: 365, unit: "days" },
      { name: "stepMinutes", label: "Start times every", kind: "number", min: 5, max: 120, unit: "minutes" },
      {
        name: "maxUpcoming",
        label: "Upcoming bookings per email",
        kind: "number",
        min: 1,
        max: 20,
        unit: "visits",
      },
    ],
  },
};

/** Sections shown as tabs under Page text. */
export const textSections: SectionKey[] = [
  "home",
  "servicesPage",
  "teamPage",
  "contactPage",
  "bookPage",
  "search",
];

/** The area of access a section belongs to. */
export const areaOf = (section: SectionKey): Area =>
  textSections.includes(section) ? "pages" : (section as Area);
