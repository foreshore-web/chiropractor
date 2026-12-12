import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getOpenings } from "@/lib/openings";
import { canChange, phoneLink } from "@/lib/site";
import { getSite } from "@/lib/site-data";
import { addDays, clinicDay, formatDate, formatTime, weekStart } from "@/lib/time";

import { BookingFlow } from "../../../book/booking-flow";
import { loadBooking } from "../load";

export const metadata: Metadata = { title: "Change your visit", referrer: "no-referrer" };

export default async function ChangeVisit({ params }: { params: Promise<{ token: string }> }) {
  const booking = await loadBooking((await params).token);
  const { booking: rules, clinic, services } = await getSite();
  const back = `/booking/${booking.token}`;
  if (booking.status !== "booked" || !canChange(booking.starts_at, rules.changeHours)) redirect(back);

  const phone = phoneLink(clinic, clinic.phones[0].number);
  const visits = services.list.filter((item) => item.visible);
  const visit = visits.find((item) => item.id === booking.visit) ?? visits[0];
  const today = clinicDay(new Date());
  const lastDay = addDays(today, rules.horizonDays);
  const day = clinicDay(booking.starts_at);
  const from = weekStart(today, day <= lastDay ? day : today);

  return (
    <div className="book">
      <h1>Change your visit</h1>
      <p className="lead">
        Now booked: {booking.visit_name}, {formatDate(booking.starts_at)}, {formatTime(booking.starts_at)}
      </p>
      {rules.open ? (
        <BookingFlow
          services={visits}
          showPrices={services.showPrices}
          phone={phone.text}
          maxUpcoming={rules.maxUpcoming}
          today={today}
          lastDay={lastDay}
          initialVisit={visit.id}
          initialFrom={from}
          initialDays={await getOpenings(visit, from, 7, booking.token)}
          initialStart={null}
          moving={booking.token}
        />
      ) : (
        <>
          <p className="lead">{rules.pausedMessage}</p>
          <div className="actions">
            <a href={phone.href} className="button">
              Call {phone.text}
            </a>
          </div>
        </>
      )}
    </div>
  );
}
