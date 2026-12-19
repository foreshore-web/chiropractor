import { z } from "zod";

// What the admin can edit on the website, and the content it starts with.
// The server checks every save against this schema.

const line = (max = 120) => z.string().trim().min(1, "This can’t be empty").max(max, "This is too long");
const optional = (max: number) => z.string().trim().max(max, "This is too long");
const webAddress = z
  .url({ protocol: /^https$/, error: "Use a full address that starts with https://" })
  .max(500);
/** Object key in the public `uploads` bucket, made by /api/admin/images. */
const image = z
  .string()
  .regex(/^site\/[a-z0-9-]+\.(jpg|png|webp)$/, "Upload the image again")
  .nullable();
const id = z.string().regex(/^[a-z0-9-]{1,60}$/);
const pairs = z.array(z.object({ title: line(), text: line(400) })).max(12);
const day = z.union([z.literal(""), z.iso.date()]);
const uniqueIds = (items: { id: string }[]) => new Set(items.map((item) => item.id)).size === items.length;

export const paymentMethods = ["visa", "mastercard", "amex", "debit", "cash"] as const;
export const socialPlatforms = ["facebook", "instagram", "x", "tiktok", "youtube", "linkedin", "website"] as const;

export const siteSchema = z.object({
  clinic: z.object({
    name: line(),
    shortName: optional(40),
    logo: image,
    street: line(200),
    city: line(),
    mapUrl: webAddress,
    gstNumber: optional(40),
    licenceNumber: optional(60),
    showNumbers: z.boolean(),
    details: z.array(z.object({ title: line(), text: line(1000) })).max(12),
    countryCode: z.string().trim().regex(/^\d{1,3}$/, "Use 1 to 3 digits, such as 1"),
    showCountryCode: z.boolean(),
    phones: z
      .array(
        z.object({
          label: optional(40),
          number: line(30).refine((value) => value.replace(/\D/g, "").length >= 7, "This number is too short"),
        }),
      )
      .min(1, "Keep at least one phone number")
      .max(5),
    emails: z
      .array(z.object({ label: optional(40), address: z.email("Use a full email address").max(200) }))
      .min(1, "Keep at least one email")
      .max(5),
  }),
  announcement: z.object({
    list: z
      .array(
        z
          .object({ id, text: line(200), from: day, until: day, visible: z.boolean() })
          .refine((item) => !item.from || !item.until || item.from <= item.until, {
            error: "The last day is before the first day",
            path: ["until"],
          }),
      )
      .max(20)
      .refine(uniqueIds, "Two announcements share an id"),
  }),
  booking: z.object({
    open: z.boolean(),
    pausedMessage: line(300),
    noticeHours: z.number().int().min(0).max(336),
    changeHours: z.number().int().min(0).max(336),
    horizonDays: z.number().int().min(1).max(365),
    stepMinutes: z.number().int().min(5).max(120),
    maxUpcoming: z.number().int().min(1).max(20),
  }),
  confirmation: z.object({
    title: line(),
    background: z.enum(["plain", "card", "navy", "orange"]),
    align: z.enum(["left", "center"]),
    blocks: z
      .array(
        z
          .object({
            id,
            kind: z.enum(["text", "button", "image", "embed"]),
            text: optional(2000),
            url: z.union([z.literal(""), webAddress]),
            image,
            alt: optional(200),
            embed: optional(5000),
            height: z.number().int().min(80).max(1200),
          })
          .superRefine((block, context) => {
            const missing = (path: string, message: string) =>
              context.addIssue({ code: "custom", path: [path], message });
            if ((block.kind === "text" || block.kind === "button") && !block.text)
              missing("text", "This can’t be empty");
            if (block.kind === "button" && !block.url) missing("url", "Add the link’s address");
            if (block.kind === "image" && !block.image) missing("image", "Upload an image first");
            if (block.kind === "embed" && !block.embed.startsWith("<"))
              missing("embed", "Paste the whole embed code. It starts with <");
          }),
      )
      .max(12)
      .refine(uniqueIds, "Two blocks share an id"),
  }),
  emails: z.object({
    bookedSubject: line(150),
    bookedText: line(1000),
    changedSubject: line(150),
    changedText: line(1000),
    cancelledSubject: line(150),
    cancelledText: line(1000),
    reminderSubject: line(150),
    reminderText: line(1000),
    footer: optional(500),
    alertsTo: z.union([z.literal(""), z.email("Use a full email address").max(200)]),
  }),
  services: z.object({
    showPrices: z.boolean(),
    list: z
      .array(
        z.object({
          id,
          name: line(),
          summary: optional(300),
          minutes: z.number().int().min(5).max(480),
          where: z.enum(["clinic", "zoom", "phone"]),
          /** Canadian dollars. null means not decided yet. */
          price: z.number().min(0).max(10_000).nullable(),
          visible: z.boolean(),
        }),
      )
      .max(40)
      .refine(uniqueIds, "Two services share an id")
      .refine((list) => list.some((item) => item.visible), "Show at least one service"),
  }),
  team: z.object({
    list: z
      .array(
        z.object({
          id,
          name: line(),
          title: optional(120),
          bio: optional(2000),
          photo: image,
          credentials: pairs,
          visible: z.boolean(),
        }),
      )
      .max(40)
      .refine(uniqueIds, "Two people share an id"),
  }),
  payment: z.object({
    methods: z.array(z.enum(paymentMethods)),
    title: line(),
    lead: optional(400),
    payTitle: line(),
    payText: optional(600),
    directBilling: z.boolean(),
    insuranceTitle: line(),
    insuranceText: line(800),
    conditions: line(800),
    bringTitle: optional(120),
    bring: z.array(z.object({ text: line(200) })).max(10),
  }),
  social: z.object({
    asIcons: z.boolean(),
    list: z.array(z.object({ platform: z.enum(socialPlatforms), url: webAddress })).max(12),
  }),
  newsletter: z.object({
    show: z.boolean(),
    title: line(),
    text: optional(400),
    buttonLabel: line(30),
    consent: line(400),
    thanks: line(200),
  }),
  home: z.object({
    title: line(),
    lead: optional(400),
    heroImage: image,
    heroAlt: optional(200),
    focusTitle: line(),
    focus: pairs,
    stepsTitle: line(),
    steps: pairs,
    closingTitle: line(),
  }),
  servicesPage: z.object({
    title: line(),
    lead: optional(400),
    techniquesTitle: line(),
    techniques: pairs,
    visitsTitle: line(),
    visitsNote: optional(200),
  }),
  teamPage: z.object({ title: line(), lead: optional(400) }),
  contactPage: z.object({
    title: line(),
    hoursTitle: line(),
    hoursNote: optional(200),
    questionsTitle: line(),
    questionsText: optional(400),
  }),
  bookPage: z.object({ title: line(), lead: optional(400), buttonLabel: line(30) }),
  search: z.object({ siteName: line(60), title: line(), description: optional(300) }),
});

export type SiteContent = z.infer<typeof siteSchema>;
export type SectionKey = keyof SiteContent;
export const isSection = (key: string): key is SectionKey => Object.hasOwn(siteSchema.shape, key);

const service = (
  serviceId: string,
  name: string,
  minutes: number,
  summary: string,
  where: "clinic" | "zoom" | "phone" = "clinic",
  price: number | null = null,
) => ({ id: serviceId, name, minutes, summary, where, price, visible: true });

// Clinic facts and services come from the clinic's public booking page (December 2026), which
// shows no prices except the free phone consultation.
export const defaults: SiteContent = {
  clinic: {
    name: "Movement Vault Chiropractic & Wellness",
    shortName: "Movement Vault",
    logo: null,
    street: "6380 Lady Hammond Rd, Unit #3",
    city: "Halifax",
    mapUrl: "https://www.google.com/maps/search/?api=1&query=6380+Lady+Hammond+Rd+Unit+3+Halifax+Nova+Scotia",
    gstNumber: "",
    licenceNumber: "",
    showNumbers: true,
    details: [],
    countryCode: "1",
    showCountryCode: false,
    phones: [{ label: "", number: "902-717-2851" }],
    emails: [{ label: "", address: "drjosieward@gmail.com" }],
  },
  announcement: { list: [] },
  booking: {
    open: true,
    pausedMessage: "Online booking is paused right now. Call us and we will find you a time.",
    noticeHours: 2,
    changeHours: 24,
    horizonDays: 60,
    stepMinutes: 30,
    maxUpcoming: 3,
  },
  confirmation: { title: "Your visit is booked", background: "card", align: "left", blocks: [] },
  emails: {
    bookedSubject: "Your visit on {date} at {time} is booked",
    bookedText: "Hi {name}, thank you for booking. Here are the details of your visit.",
    changedSubject: "Your visit is moved to {date} at {time}",
    changedText: "Hi {name}, we have changed your booking. Here are the new details.",
    cancelledSubject: "Your visit on {date} at {time} is cancelled",
    cancelledText: "Hi {name}, your visit is cancelled. You can book another one whenever it suits you.",
    reminderSubject: "Reminder: your visit on {date} at {time}",
    reminderText: "Hi {name}, this is a reminder of your visit. We look forward to seeing you.",
    footer: "",
    alertsTo: "",
  },
  services: {
    showPrices: true,
    list: [
      service("first-visit", "Initial assessment and treatment", 60, "New patients only"),
      service("follow-up", "Chiropractic treatment", 30, "Existing patients only"),
      service(
        "treatment-acupuncture",
        "Chiropractic treatment and acupuncture",
        30,
        "A follow-up with acupuncture, once you have had your initial assessment",
      ),
      service("treatment-extended", "Extended chiropractic treatment", 45, "For more than one area of complaint"),
      service(
        "reassessment",
        "Reassessment and treatment",
        45,
        "For a new complaint not yet treated at the clinic",
      ),
      service(
        "virtual-first-visit",
        "Initial virtual visit",
        60,
        "History, physical exam and clinical impression over Zoom",
        "zoom",
      ),
      service("virtual-follow-up", "Virtual treatment", 30, "Education and exercise prescription over Zoom", "zoom"),
      service("phone-consultation", "Phone consultation", 15, "Find out if chiropractic is right for you", "phone", 0),
    ],
  },
  team: {
    list: [
      {
        id: "josie-ward",
        name: "Dr. Josie Ward",
        title: "Chiropractor",
        bio: "Dr. Ward believes movement is one of the best tools for improving health and reducing pain. Outside the clinic she is training for a marathon, trying a new exercise class or exploring the outdoors, so she knows how frustrating it is when an injury gets in the way.",
        photo: null,
        credentials: [
          { title: "Doctor of Chiropractic", text: "Canadian Memorial Chiropractic College, Toronto" },
          {
            title: "MSc, Integrative Biosciences",
            text: "Western University, pelvic floor health in female athletes",
          },
          { title: "BSc, Kinesiology", text: "University of Prince Edward Island" },
        ],
        visible: true,
      },
    ],
  },
  payment: {
    methods: [...paymentMethods],
    title: "Payment and insurance",
    lead: "Pay the way that suits you, and let us deal with your insurance company.",
    payTitle: "Ways to pay",
    payText: "Payment is due at the end of each visit.",
    directBilling: true,
    insuranceTitle: "We bill your insurance directly",
    insuranceText:
      "We work directly with insurance companies. We send your claim for you, and you pay only the difference: the part your plan doesn’t cover.",
    conditions:
      "Conditions apply. Coverage depends on your plan, and your insurer decides what it pays. If your insurer or plan doesn’t allow direct billing, you pay for the visit and we give you a receipt to claim it yourself.",
    bringTitle: "Bring to your first visit",
    bring: [
      { text: "Your insurance card, or your policy and member ID numbers" },
      { text: "The plan member’s name and date of birth, if the plan isn’t yours" },
      { text: "Details of any second plan" },
    ],
  },
  social: { asIcons: true, list: [] },
  newsletter: {
    show: false,
    title: "Keep moving between visits",
    text: "Exercises, running tips and clinic news from Dr. Ward, now and then.",
    buttonLabel: "Sign up",
    consent: "By signing up you agree to get email from the clinic. You can unsubscribe at any time.",
    thanks: "Thank you. You are on the list.",
  },
  home: {
    title: "Chiropractic care that gets you moving again",
    lead: "Hands-on treatment, rehab exercise and clear answers from Dr. Josie Ward in Halifax, for runners, expecting mothers and anyone slowed down by pain.",
    heroImage: null,
    heroAlt: "",
    focusTitle: "What Dr. Ward focuses on",
    focus: [
      { title: "Running injuries", text: "Getting you back to training, and keeping the next injury away" },
      { title: "Pregnancy and exercise", text: "Staying active and comfortable while your body changes" },
      {
        title: "Women’s health",
        text: "Care informed by Dr. Ward’s research on pelvic floor health in athletes",
      },
      { title: "Feet, ankles and legs", text: "Ankle sprains, plantar fasciitis and muscle imbalances" },
    ],
    stepsTitle: "How a visit works",
    steps: [
      { title: "We talk", text: "Your goals, what hurts and what you want to get back to" },
      { title: "We assess", text: "How you move, and what is behind the problem" },
      { title: "We treat", text: "Hands-on care matched to you, from soft tissue work to adjustments" },
      { title: "You keep moving", text: "Exercises and know-how to make the result last" },
    ],
    closingTitle: "Find a time that fits your training",
  },
  servicesPage: {
    title: "Care built around how you move",
    lead: "Every plan is tailored to you. These are the techniques Dr. Ward may combine in your treatment.",
    techniquesTitle: "Techniques",
    techniques: [
      { title: "Soft tissue therapy", text: "Hands-on work for tight or sore muscles and tendons" },
      { title: "Chiropractic adjustments", text: "A quick, controlled movement applied to a stiff joint" },
      { title: "Joint mobilizations", text: "Slower, gentler movement to ease a joint through its range" },
      { title: "Acupuncture or dry needling", text: "Thin needles placed at points chosen for your treatment" },
      { title: "Corrective exercise", text: "Exercises to practise between visits, matched to your goals" },
      { title: "Taping and cupping", text: "Used alongside other care when they suit you" },
    ],
    visitsTitle: "Visits and prices",
    visitsNote: "",
  },
  teamPage: { title: "The people who look after you", lead: "" },
  contactPage: {
    title: "Visit the clinic",
    hoursTitle: "Hours",
    hoursNote: "Sample hours, to be confirmed by the clinic",
    questionsTitle: "Questions",
    questionsText: "Please keep health details for your visit.",
  },
  bookPage: { title: "Book a visit", lead: "", buttonLabel: "Book a visit" },
  search: {
    siteName: "Movement Vault",
    title: "Movement Vault Chiropractic & Wellness, Halifax",
    description: "Movement-focused chiropractic care in Halifax with Dr. Josie Ward.",
  },
};
