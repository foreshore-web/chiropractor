import { noteKinds, treatments } from "@/lib/patient-schema";

import type { Field } from "../sections";

// Describes the patient file and visit note forms. The note page uses the same list to show notes.

export type Group = { title: string; fields: Field[] };

const text = (name: string, label: string, hint?: string): Field => ({
  name,
  label,
  hint,
  kind: "text",
  optional: true,
});
const area = (name: string, label: string, hint?: string): Field => ({
  name,
  label,
  hint,
  kind: "area",
  optional: true,
});

export const basicFields: Field[] = [
  { name: "name", label: "Full name", kind: "text" },
  { name: "phone", label: "Phone", kind: "tel", optional: true },
  { name: "email", label: "Email", kind: "email", optional: true },
  { name: "birth_date", label: "Date of birth", kind: "date" },
];

export const patientGroups: Group[] = [
  {
    title: "Person",
    fields: [
      ...basicFields,
      {
        ...area("alerts", "Alerts", "Shown at the top of the file, such as allergies or a pacemaker"),
        rows: 2,
      } as Field,
      text("preferredName", "Preferred name"),
      text("pronouns", "Pronouns"),
      text("otherPhone", "Other phone"),
      {
        name: "contactBy",
        label: "Best way to reach them",
        kind: "select",
        options: [
          ["", "Not asked"],
          ["phone", "Phone call"],
          ["text", "Text message"],
          ["email", "Email"],
        ],
      },
      text("occupation", "Occupation"),
      text("referredBy", "Referred by"),
    ],
  },
  {
    title: "Address",
    fields: [
      text("street", "Street"),
      text("city", "City"),
      text("province", "Province"),
      text("postalCode", "Postal code"),
    ],
  },
  {
    title: "Emergency contact",
    fields: [
      text("emergencyName", "Name"),
      text("emergencyRelation", "Relation"),
      text("emergencyPhone", "Phone"),
    ],
  },
  {
    title: "Health history",
    fields: [
      area("mainComplaint", "Main complaint"),
      area("goals", "Goals"),
      area("conditions", "Medical conditions"),
      area("injuries", "Past injuries and surgeries"),
      area("medications", "Medications and supplements"),
      area("allergies", "Allergies"),
      area("pregnancy", "Pregnancy and postpartum"),
      area("imaging", "X-rays, scans and test results"),
      area("familyHistory", "Family history"),
      area("activities", "Sports and activities"),
      area("lifestyle", "Lifestyle", "Such as sleep, stress, smoking and work posture"),
      text("familyDoctor", "Family doctor"),
      area("otherProviders", "Other care they get"),
    ],
  },
  {
    title: "Insurance",
    fields: [
      text("insurer", "Insurance company"),
      text("policyNumber", "Policy or group number"),
      text("memberId", "Member ID"),
      text("planHolder", "Plan holder, if someone else"),
      { name: "planHolderBirthDate", label: "Plan holder’s date of birth", kind: "date" },
      area("secondPlan", "Second plan"),
    ],
  },
  {
    title: "Consent and office",
    fields: [
      { name: "treatmentConsentOn", label: "Consent to treatment signed on", kind: "date" },
      { name: "privacyConsentOn", label: "Privacy consent signed on", kind: "date" },
      area("consentNotes", "Notes about consent"),
      area("officeNotes", "Office notes", "Such as billing or scheduling"),
    ],
  },
];

const painScale: Field = {
  name: "",
  label: "",
  kind: "select",
  options: [["", "Not asked"], ...Array.from({ length: 11 }, (_, n) => [`${n}`, `${n} of 10`] as const)],
};
const only = (kinds: string[], field: Field): Field => ({ ...field, when: { field: "kind", is: kinds } });
const treated = ["visit", "virtual"];
const spoken = [...treated, "phone"];

export const noteGroups: Group[] = [
  {
    title: "Visit",
    fields: [
      {
        name: "kind",
        label: "Kind of note",
        kind: "select",
        options: Object.entries(noteKinds),
      },
      text("reason", "Reason"),
      only(treated, text("bodyArea", "Body area", "Such as lower back, left side")),
    ],
  },
  {
    title: "What the patient says",
    fields: [
      only(spoken, area("subjective", "Symptoms and changes since last time")),
      only(treated, { ...painScale, name: "painBefore", label: "Pain before" }),
    ],
  },
  {
    title: "Findings",
    fields: [
      only(treated, area("objective", "Examination", "Such as range of motion, strength and tests")),
      only(spoken, area("assessment", "Assessment", "Your clinical impression or diagnosis")),
    ],
  },
  {
    title: "Treatment",
    fields: [
      only(treated, { name: "consent", label: "Patient agreed to today’s treatment", kind: "toggle" }),
      only(treated, { name: "treatments", label: "Given today", kind: "checks", options: treatments }),
      only(treated, area("treatmentDetails", "Details")),
      only(treated, area("response", "How the patient responded")),
      only(treated, { ...painScale, name: "painAfter", label: "Pain after" }),
    ],
  },
  {
    title: "Plan",
    fields: [
      only(treated, area("exercises", "Home exercises")),
      only(spoken, area("plan", "Plan")),
      only(spoken, text("followUp", "Next visit", "Such as in 2 weeks")),
    ],
  },
  { title: "Office", fields: [area("officeNote", "Office note")] },
];

/** A value in words, for reading. Empty when there is nothing to show. */
export function describeValue(field: Field, value: unknown): string {
  if (field.kind === "toggle") return value ? "Yes" : "";
  if (field.kind === "checks")
    return field.options
      .filter(([key]) => (value as string[] | undefined)?.includes(key))
      .map(([, label]) => label)
      .join(", ");
  if (field.kind === "select")
    return value ? (field.options.find(([key]) => key === value)?.[1] ?? "") : "";
  return typeof value === "string" ? value : "";
}
