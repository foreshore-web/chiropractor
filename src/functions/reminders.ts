import { attachDatabasePool } from "@neon/functions";
import { parseTriggerInvocation } from "@neon/functions/triggers";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { mailReady, sendDue } from "../lib/mail";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
attachDatabasePool(pool);
const db = drizzle(pool);

/** Every hour: sends reminders, and emails that failed the first time. */
export default async function handler(request: Request): Promise<Response> {
  // Only Neon's trigger can send this header, so nobody else can start a run.
  const parsed = await parseTriggerInvocation(request);
  if (!parsed.ok)
    return Response.json({ error: parsed.error }, { status: parsed.error === "invalid_body" ? 400 : 401 });
  // Checked before the first query, so an unused mailer never wakes the database.
  if (!mailReady()) return Response.json({ skipped: "Mail settings are missing" });

  const total = { sent: 0, failed: 0 };
  for (;;) {
    // Runs are an hour apart, so looking half an hour ahead keeps reminders within 30 minutes.
    const { sent, failed } = await sendDue(db, { aheadMinutes: 30 });
    total.sent += sent;
    total.failed += failed;
    if (sent + failed === 0) return Response.json(total);
  }
}
