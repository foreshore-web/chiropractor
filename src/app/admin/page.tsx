import Link from "next/link";

import { type Area, can } from "@/lib/areas";
import { env } from "@/lib/env";
import { mailReady } from "@/lib/mail";
import { SEARCH_ENGINES } from "@/lib/site";
import { getSite } from "@/lib/site-data";
import type { SiteContent } from "@/lib/site-schema";
import { loadSchedule, requireStaff } from "@/lib/staff";
import { clinicDay, clinicInstant, formatLongDay, readDay } from "@/lib/time";

import { BookingSwitch } from "./booking-switch";
import { Overview } from "./overview";
import { RealtimeRoot } from "./realtime-root";

type Task = { label: string; href: string; area: Area };

/** What still needs the clinic's input before the site is finished. */
function toDo({ contactPage, home, services, social, team }: SiteContent): Task[] {
  const unpriced = services.list.filter((item) => item.visible && item.price === null).length;
  const noPhoto = team.list.some((member) => member.visible && !member.photo);
  const tasks: (Task | false)[] = [
    unpriced > 0 &&
      services.showPrices && {
        label: `Add ${unpriced} missing ${unpriced === 1 ? "price" : "prices"}, or hide prices`,
        href: "/admin/edit/services",
        area: "services",
      },
    !home.heroImage && { label: "Add a main photo to the home page", href: "/admin/edit/home", area: "pages" },
    noPhoto && { label: "Add team photos", href: "/admin/edit/team", area: "team" },
    /sample/i.test(contactPage.hoursNote) && {
      label: "Set the real opening hours, then remove the sample note from the Contact page",
      href: "/admin/hours",
      area: "hours",
    },
    !mailReady() && { label: "Set up email sending", href: "/admin/edit/emails", area: "emails" },
    social.list.length === 0 && { label: "Add social links", href: "/admin/edit/social", area: "social" },
  ];
  return tasks.filter((task) => task !== false);
}

type Props = { searchParams: Promise<{ from?: string | string[]; to?: string | string[] }> };

export default async function OverviewPage({ searchParams }: Props) {
  const user = await requireStaff("bookings");
  const query = await searchParams;
  const today = clinicDay(new Date());
  const from = readDay(query.from);
  const to = readDay(query.to) ?? from;
  // Dates typed the wrong way round still mean the same days.
  const range = from && to ? (from <= to ? { from, to } : { from: to, to: from }) : null;
  const since = range && range.from < today ? range.from : today;
  const [site, schedule] = await Promise.all([
    getSite(),
    loadSchedule(user.id, clinicInstant(since, 0)),
  ]);
  const tasks = toDo(site).filter((task) => can(user.areas, task.area));

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Overview</h1>
          <p className="muted">{formatLongDay(today)}</p>
        </div>
        {can(user.areas, "calendar") && (
          <Link href="/admin/calendar" className="button small">
            Add a booking
          </Link>
        )}
      </div>
      <div className="admin-columns">
        <div className="stack">
          <RealtimeRoot key={schedule.sealedQuery.queryFingerprint} url={env.realtimeUrl}>
            <Overview {...schedule} today={today} range={range} />
          </RealtimeRoot>
        </div>
        <div className="stack">
          {can(user.areas, "booking") && <BookingSwitch userId={user.id} open={site.booking.open} />}
          {tasks.length > 0 && (
            <section className="panel">
              <h2>To finish the website</h2>
              <ul className="plain tasks">
                {tasks.map((task) => (
                  <li key={task.label}>
                    <Link href={task.href}>{task.label}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!SEARCH_ENGINES && <p className="muted">Search engines are kept out until launch</p>}
        </div>
      </div>
    </>
  );
}
