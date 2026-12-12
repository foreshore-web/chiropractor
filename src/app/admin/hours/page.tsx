import Link from "next/link";

import { opening_hours } from "@/db/schema";
import { can } from "@/lib/areas";
import { getDb } from "@/lib/db";
import { requireStaff } from "@/lib/staff";

import { HoursForm } from "./hours-form";

export default async function Hours() {
  const user = await requireStaff("hours");
  const hours = await getDb().select().from(opening_hours);
  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Opening hours</h1>
          <p className="muted">
            Shown on the website and used for online booking.
            {can(user.areas, "calendar") && (
              <>
                {" "}
                For holidays and breaks, <Link href="/admin/calendar">block time in the calendar</Link>
              </>
            )}
          </p>
        </div>
      </div>
      <HoursForm hours={hours} userId={user.id} />
    </>
  );
}
