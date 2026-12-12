import type { Metadata } from "next";
import Link from "next/link";

import { findService, getOpenings } from "@/lib/openings";
import { phoneLink } from "@/lib/site";
import { getSite } from "@/lib/site-data";
import { addDays, clinicDay, weekStart } from "@/lib/time";

import { BookingFlow } from "./booking-flow";

export const metadata: Metadata = { title: "Book a visit" };

type Props = { searchParams: Promise<{ visit?: string | string[]; start?: string | string[] }> };

export default async function Book({ searchParams }: Props) {
  const query = await searchParams;
  const { booking, bookPage, clinic, services } = await getSite();
  const phone = phoneLink(clinic, clinic.phones[0].number);
  const head = (
    <>
      <h1>{bookPage.title}</h1>
      {bookPage.lead && <p className="lead">{bookPage.lead}</p>}
      <p>
        Already booked? <Link href="/find-booking">Find my booking</Link> to view, move or cancel it.
      </p>
    </>
  );
  if (!booking.open)
    return (
      <div className="book">
        {head}
        <p className="lead">{booking.pausedMessage}</p>
        <div className="actions">
          <a href={phone.href} className="button">
            Call {phone.text}
          </a>
        </div>
      </div>
    );

  const visits = services.list.filter((item) => item.visible);
  const visit = (await findService(query.visit)) ?? visits[0];
  const today = clinicDay(new Date());
  const lastDay = addDays(today, booking.horizonDays);

  // A link from the home page carries a start time: open the week that contains it.
  const start = new Date(typeof query.start === "string" ? query.start : "");
  const linked = Number.isNaN(start.getTime()) ? null : start;
  const wanted = linked ? clinicDay(linked) : today;
  const inRange = wanted >= today && wanted <= lastDay;
  const from = weekStart(today, inRange ? wanted : today);

  return (
    <div className="book">
      {head}
      <BookingFlow
        services={visits}
        showPrices={services.showPrices}
        phone={phone.text}
        maxUpcoming={booking.maxUpcoming}
        today={today}
        lastDay={lastDay}
        initialVisit={visit.id}
        initialFrom={from}
        initialDays={await getOpenings(visit, from, 7)}
        initialStart={linked?.toISOString() ?? null}
      />
    </div>
  );
}
