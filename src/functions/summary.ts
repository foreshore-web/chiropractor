import { attachDatabasePool } from "@neon/functions";
import { and, asc, eq, gt, gte, lt } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { Pool } from "pg";

import { bookings, staff } from "../db/schema";
import { can } from "../lib/areas";
import { addDays, clinicDay, clinicInstant } from "../lib/time";

// Neon injects these into the deployed function.
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
attachDatabasePool(pool);
const db = drizzle(pool);
const jwks = createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL!));
const issuer = new URL(process.env.NEON_AUTH_BASE_URL!).origin;

// Any origin may call: access depends on the bearer token alone, never on cookies.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization",
  "Access-Control-Max-Age": "86400",
};
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { ...cors, "Cache-Control": "private, no-store" } });

async function verifyUser(request: Request): Promise<string | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer });
    return payload.sub ?? null;
  } catch {
    return null;
  }
}

/** Visits today and this coming week, and the next start time. Staff only. */
export default async function handler(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  // The URL is public, so verify the caller before doing any work.
  const userId = await verifyUser(request);
  if (!userId) return json({ error: "UNAUTHENTICATED" }, 401);
  if (request.method !== "GET") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
  const [member] = await db.select().from(staff).where(eq(staff.user_id, userId));
  if (!member || !(can(member.areas, "bookings") || can(member.areas, "calendar")))
    return json({ error: "FORBIDDEN" }, 403);

  const now = new Date();
  const today = clinicDay(now);
  const booked = eq(bookings.status, "booked");
  const between = (from: string, to: string) =>
    and(booked, gte(bookings.starts_at, clinicInstant(from, 0)), lt(bookings.starts_at, clinicInstant(to, 0)));

  const [todayCount, weekCount, [next]] = await Promise.all([
    db.$count(bookings, between(today, addDays(today, 1))),
    db.$count(bookings, between(today, addDays(today, 7))),
    db
      .select({ starts_at: bookings.starts_at })
      .from(bookings)
      .where(and(booked, gt(bookings.starts_at, now)))
      .orderBy(asc(bookings.starts_at))
      .limit(1),
  ]);
  return json({ today: todayCount, week: weekCount, next: next?.starts_at ?? null });
}
