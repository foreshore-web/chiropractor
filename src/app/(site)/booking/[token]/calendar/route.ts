import { calendarFile } from "@/lib/calendar-links";
import { calendarEvent } from "@/lib/email-content";
import { getSite } from "@/lib/site-data";

import { loadBooking } from "../load";

/** The visit as a calendar file, which phones and computers open in their calendar app. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const booking = await loadBooking((await params).token);
  if (booking.status === "cancelled") return new Response("This visit is cancelled", { status: 410 });
  return new Response(calendarFile(calendarEvent(await getSite(), booking)), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="visit.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
