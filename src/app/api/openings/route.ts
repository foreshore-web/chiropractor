import { z } from "zod";

import { findService, getOpenings } from "@/lib/openings";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const visit = await findService(params.get("visit"));
  const from = params.get("from") ?? "";
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(from) && !Number.isNaN(Date.parse(`${from}T00:00:00Z`));
  if (!visit || !valid) return Response.json({ error: "INVALID_INPUT" }, { status: 400 });
  const moving = z.uuid().safeParse(params.get("moving")).data;
  return Response.json(await getOpenings(visit, from, 7, moving), {
    headers: { "Cache-Control": "no-store" },
  });
}
