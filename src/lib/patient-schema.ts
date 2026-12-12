import { z } from "zod";

// What a patient file and a visit note hold. Safe in the browser: the forms use it too.
// Every field has a default, so fields can be added without changing saved files.

const short = z.string().trim().max(200, "This is too long").default("");
const long = z.string().trim().max(5000, "This is too long").default("");
const day = z.union([z.literal(""), z.iso.date()]).default("");

export const profileSchema = z.object({
  preferredName: short,
  pronouns: short,
  otherPhone: short,
  street: short,
  city: short,
  province: short,
  postalCode: short,
  contactBy: z.enum(["", "phone", "text", "email"]).default(""),
  occupation: short,
  activities: long,
  referredBy: short,

  emergencyName: short,
  emergencyRelation: short,
  emergencyPhone: short,

  mainComplaint: long,
  goals: long,
  conditions: long,
  injuries: long,
  medications: long,
  allergies: long,
  pregnancy: long,
  imaging: long,
  familyHistory: long,
  lifestyle: long,
  familyDoctor: short,
  otherProviders: long,

  insurer: short,
  policyNumber: short,
  memberId: short,
  planHolder: short,
  planHolderBirthDate: day,
  secondPlan: long,

  treatmentConsentOn: day,
  privacyConsentOn: day,
  consentNotes: long,
  officeNotes: long,
});
export type Profile = z.infer<typeof profileSchema>;

export const patientSchema = z.object({
  name: z.string().trim().min(1, "Add the patient’s name").max(100),
  email: z.union([z.literal(""), z.email("Use a full email address").max(200).toLowerCase()]),
  phone: z.string().trim().max(30),
  birth_date: day,
  alerts: z.string().trim().max(500, "This is too long"),
  ...profileSchema.shape,
});
export type PatientValues = z.infer<typeof patientSchema>;

export const treatments = [
  ["soft-tissue", "Soft tissue therapy"],
  ["adjustment", "Chiropractic adjustment"],
  ["mobilization", "Joint mobilization"],
  ["acupuncture", "Acupuncture or dry needling"],
  ["exercise", "Corrective exercise"],
  ["taping", "Taping"],
  ["cupping", "Cupping"],
  ["education", "Advice and education"],
] as const;

const pain = z.enum(["", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]).default("");
export const noteSchema = z.object({
  kind: z.enum(["visit", "phone", "virtual", "missed", "office"]).default("visit"),
  reason: short,
  bodyArea: short,
  painBefore: pain,
  painAfter: pain,
  subjective: long,
  objective: long,
  assessment: long,
  consent: z.boolean().default(false),
  treatments: z.array(z.enum(treatments.map(([key]) => key))).default([]),
  treatmentDetails: long,
  response: long,
  exercises: long,
  plan: long,
  followUp: short,
  officeNote: long,
});
export type NoteContent = z.infer<typeof noteSchema>;

export const noteKinds: Record<NoteContent["kind"], string> = {
  visit: "Clinic visit",
  virtual: "Virtual visit",
  phone: "Phone call",
  missed: "Missed visit",
  office: "Office note",
};

/** "P-0042" */
export const formatFile = (number: number) => `P-${String(number).padStart(4, "0")}`;
/** Reads "P-0042", "p42" or "42". */
export const readFile = (typed: string) => {
  const digits = typed.trim().match(/^p?-?0*(\d{1,8})$/i)?.[1];
  return digits ? Number(digits) : null;
};

/** Whole years on `today`, both YYYY-MM-DD. */
export const ageOn = (birthDate: string, today: string) =>
  Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (today.slice(5) < birthDate.slice(5) ? 1 : 0);
