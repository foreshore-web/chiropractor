import { z } from "zod";

import { getStaff, sealSchedule } from "@/lib/staff";

const headers = { "Cache-Control": "private, no-store" };
const input = z.object({ userId: z.string(), since: z.iso.datetime() });

// Renews the sealed live schedule before it expires.
export async function POST(request: Request) {
  const body = input.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "INVALID_INPUT" }, { status: 400, headers });
  const user = await getStaff(body.data.userId, "bookings", "calendar");
  if (!user) return Response.json({ error: "UNAUTHENTICATED" }, { status: 401, headers });
  return Response.json(await sealSchedule(user.id, new Date(body.data.since)), { headers });
}
