import "server-only";

import { createRealtime } from "@neon/realtime/server";
import { drizzleAdapter } from "@neon/realtime-drizzle";
import { and, asc, eq, gte, sql } from "drizzle-orm";
import { redirect } from "next/navigation";

import { getUser } from "@/auth/server";
import { bookings, staff } from "@/db/schema";

import { type Area, can, homePage } from "./areas";
import { getDb } from "./db";
import { env } from "./env";

/**
 * The signed-in user if they are staff, or null. Check it before every staff read and write.
 * With areas, they also need access to at least one of them.
 */
export async function getStaff(pageUserId?: string, ...anyOf: Area[]) {
  const user = await getUser(pageUserId);
  if (!user) return null;
  const [row] = await getDb()
    .select({ areas: staff.areas })
    .from(staff)
    .where(eq(staff.user_id, user.id));
  if (!row) return null;
  if (anyOf.length > 0 && !anyOf.some((area) => can(row.areas, area))) return null;
  return { id: user.id, email: user.email, areas: row.areas };
}

/** For admin pages. Every page calls it: a layout isn't checked again when moving between pages. */
export async function requireStaff(...anyOf: Area[]) {
  const user = await getUser();
  if (!user) redirect("/auth/sign-in");
  const member = await getStaff(user.id);
  if (!member) redirect("/auth/no-access");
  if (anyOf.length > 0 && !anyOf.some((area) => can(member.areas, area))) redirect(homePage(member.areas));
  return member;
}

const createServer = () =>
  createRealtime({
    secret: env.realtimeSecret,
    db: new URL(env.databaseUrl).pathname.slice(1),
    adapter: drizzleAdapter(),
  });
let realtime: ReturnType<typeof createServer> | undefined;

// Joins the staff table, so a live schedule empties as soon as someone's access is taken away.
function scheduleQuery(staffId: string, since: Date) {
  return getDb()
    .select({
      id: bookings.id,
      number: bookings.number,
      visit_name: bookings.visit_name,
      starts_at: bookings.starts_at,
      ends_at: bookings.ends_at,
      name: bookings.name,
      email: bookings.email,
      phone: bookings.phone,
      note: bookings.note,
      created_at: bookings.created_at,
    })
    .from(bookings)
    .innerJoin(
      staff,
      and(
        eq(staff.user_id, staffId),
        sql`(${staff.areas} is null or ${staff.areas} && array['bookings', 'calendar'])`,
      ),
    )
    .where(and(eq(bookings.status, "booked"), gte(bookings.ends_at, since)))
    .orderBy(asc(bookings.starts_at), asc(bookings.id));
}

export type ScheduleRow = Awaited<ReturnType<typeof scheduleQuery>>[number];

export const sealSchedule = (staffId: string, since: Date) =>
  (realtime ??= createServer()).seal({ query: scheduleQuery(staffId, since) });

export async function loadSchedule(staffId: string, since: Date) {
  const [rows, sealedQuery] = await Promise.all([
    scheduleQuery(staffId, since),
    sealSchedule(staffId, since),
  ]);
  return { initialRows: rows, sealedQuery, userId: staffId, since: since.toISOString() };
}
