import type { Metadata } from "next";
import Link from "next/link";

import { ConfirmationMessage } from "@/components/confirmation-message";
import { MapLink } from "@/components/map-link";
import { googleLink, outlookLink } from "@/lib/calendar-links";
import { calendarEvent } from "@/lib/email-content";
import { mailReady } from "@/lib/mail";
import {
  canChange,
  describePlace,
  describeReminders,
  fillIn,
  formatNumber,
  formatPrice,
  fullAddress,
  phoneLink,
} from "@/lib/site";
import { getSite, imageBase } from "@/lib/site-data";
import { formatDate, formatStamp, formatTime } from "@/lib/time";

import { CancelVisit } from "./cancel-visit";
import { loadBooking } from "./load";

// The address is the patient's key to the booking, so never send it to other sites.
export const metadata: Metadata = { title: "Your visit", referrer: "no-referrer" };

export default async function Booking({ params }: { params: Promise<{ token: string }> }) {
  const booking = await loadBooking((await params).token);
  const site = await getSite();
  const { booking: rules, clinic, confirmation, services, team } = site;
  const cancelled = booking.status === "cancelled";
  const over = booking.starts_at <= new Date();
  const visit = services.list.find((item) => item.id === booking.visit);
  const people = team.list.filter((member) => member.visible);
  const inPerson = !visit || visit.where === "clinic";
  const price = visit && formatPrice(visit.price, services.showPrices);
  const phone = phoneLink(clinic, clinic.phones[0].number);
  const number = formatNumber(booking.number);
  const event = calendarEvent(site, booking);
  const emailed = mailReady() && booking.email !== "";
  const values = {
    name: booking.name,
    service: booking.visit_name,
    date: formatDate(booking.starts_at),
    time: formatTime(booking.starts_at),
    number,
  };

  return (
    <div className="confirmation">
      <h1>{cancelled ? "This visit is cancelled" : fillIn(confirmation.title, values)}</h1>
      <p className="chosen">
        <strong>
          {values.date}, {values.time}
        </strong>
        <span>
          {booking.visit_name}
          {people.length === 1 && ` with ${people[0].name}`}
          {price && `, ${price.toLowerCase()}`}
        </span>
        <span>
          {describePlace(visit?.where, clinic)}
        </span>
      </p>
      <p className="booking-number">
        <span className="muted">Booking number</span>
        <strong>{number}</strong>
        <span className="muted">Booked {formatStamp(booking.created_at)}</span>
      </p>
      {cancelled ? (
        <Link href="/book" className="button">
          Book another visit
        </Link>
      ) : (
        <>
          {!over && (
            <p>
              {emailed ? (
                <>We are sending the details to {booking.email}. </>
              ) : (
                <>Write this number down. </>
              )}
              With the booking number and your email address you can open this visit again from{" "}
              <Link href="/find-booking">Find my booking</Link>.
              {emailed && booking.reminders.length > 0 && (
                <> We will email you a reminder {describeReminders(booking.reminders)}.</>
              )}
            </p>
          )}
          {!over && (
            <section className="add-calendar" aria-labelledby="add-calendar">
              <h2 id="add-calendar">Add to your calendar</h2>
              <div className="actions">
                <a href={googleLink(event)} target="_blank" rel="noreferrer" className="button secondary">
                  Google
                </a>
                <a href={outlookLink(event)} target="_blank" rel="noreferrer" className="button secondary">
                  Outlook
                </a>
                <a href={`/booking/${booking.token}/calendar`} className="button secondary">
                  Apple or other
                </a>
              </div>
            </section>
          )}
          <ConfirmationMessage confirmation={confirmation} values={values} imageBase={imageBase()} />
          <div className="actions">
            {canChange(booking.starts_at, rules.changeHours) && (
              <>
                <Link href={`/booking/${booking.token}/change`} className="button secondary">
                  Change visit
                </Link>
                <CancelVisit token={booking.token} />
              </>
            )}
            {inPerson && !over && (
              <MapLink address={fullAddress(clinic)} mapUrl={clinic.mapUrl} className="button secondary">
                Get directions
              </MapLink>
            )}
          </div>
          {!over && !canChange(booking.starts_at, rules.changeHours) && (
            <p>
              Your visit starts in less than {rules.changeHours} hours, so it can’t be changed online. Call{" "}
              <a href={phone.href}>{phone.text}</a> to move or cancel it.
            </p>
          )}
        </>
      )}
    </div>
  );
}
