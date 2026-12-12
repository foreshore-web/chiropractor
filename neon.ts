import { defineConfig } from "@neon/config/v1";

// Set these in .env.local (see README). Without them, emails wait and nothing is sent.
const mail = (name: string) => ({ value: process.env[name], required: false as const });

export default defineConfig({
  auth: true,
  buckets: {
    // Clinic photos shown on the public site. Never put patient files here.
    uploads: { access: "public_read" },
  },
  functions: {
    summary: {
      name: "Staff day summary",
      source: "src/functions/summary.ts",
    },
    reminders: {
      name: "Reminder emails",
      source: "src/functions/reminders.ts",
      env: {
        SMTP_HOST: mail("SMTP_HOST"),
        SMTP_PORT: mail("SMTP_PORT"),
        SMTP_USER: mail("SMTP_USER"),
        SMTP_PASSWORD: mail("SMTP_PASSWORD"),
        EMAIL_FROM: mail("EMAIL_FROM"),
        APP_URL: mail("APP_URL"),
      },
    },
  },
  triggers: {
    "hourly-reminders": { type: "schedule", function: "reminders", cron: "0 * * * *" },
  },
  preview: {
    realtime: true,
  },
});
