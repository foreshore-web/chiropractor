import Link from "next/link";

import { Figure } from "@/components/mark";
import { Newsletter } from "@/components/newsletter";
import { PaymentBadges } from "@/components/payment-badges";
import { Person } from "@/components/person";
import { getOpenings } from "@/lib/openings";
import { phoneLink } from "@/lib/site";
import { getSite, imageUrl } from "@/lib/site-data";
import { clinicDay } from "@/lib/time";

export default async function Home() {
  const { booking, bookPage, clinic, home, newsletter, payment, services, team } = await getSite();
  const first = services.list.find((item) => item.visible)!;
  const days = await getOpenings(first, clinicDay(new Date()), 14);
  const next = days.filter((day) => day.openings.length > 0).slice(0, 3);
  const phone = phoneLink(clinic, clinic.phones[0].number);
  const hero = imageUrl(home.heroImage);
  const people = team.list.filter((member) => member.visible);

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1>{home.title}</h1>
          <p className="lead">{home.lead}</p>
          <div className="actions">
            <Link href="/book" className="button">
              {bookPage.buttonLabel}
            </Link>
            <a href={phone.href} className="button secondary">
              Call {phone.text}
            </a>
          </div>
        </div>
        <div className="hero-visual">
          {hero ? (
            <img src={hero} alt={home.heroAlt} fetchPriority="high" />
          ) : (
            <Figure className="hero-figure" />
          )}
          <div className="next-card">
            <h2>{booking.open ? "Next openings" : "Online booking is paused"}</h2>
            {!booking.open && <p>{booking.pausedMessage}</p>}
            {booking.open && next.length === 0 && (
              <p>No openings in the next two weeks. Call {phone.text}.</p>
            )}
            {next.length > 0 && (
              <ul>
                {next.map((day) => (
                  <li key={day.day}>
                    <span>
                      {day.weekday}, {day.short}
                    </span>
                    <span className="next-times">
                      {day.openings.slice(0, 2).map((opening) => (
                        <Link
                          key={opening.start}
                          className="time"
                          href={`/book?start=${encodeURIComponent(opening.start)}`}
                        >
                          {opening.time}
                        </Link>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {home.focus.length > 0 && (
        <section className="section split">
          <h2>{home.focusTitle}</h2>
          <dl className="focus">
            {home.focus.map((item) => (
              <div key={item.title}>
                <dt>{item.title}</dt>
                <dd>{item.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {home.steps.length > 0 && (
        <section className="section">
          <h2>{home.stepsTitle}</h2>
          <ol className="steps">
            {home.steps.map((item) => (
              <li key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {people[0] && <Person member={people[0]} />}
      {people.length > 1 && (
        <p className="section flush">
          <Link href="/team">Meet the whole team</Link>
        </p>
      )}

      {payment.directBilling && (
        <section className="section split">
          <h2>{payment.insuranceTitle}</h2>
          <div className="stack">
            <p className="lead">{payment.insuranceText}</p>
            <PaymentBadges methods={payment.methods} />
            <p className="muted">
              Conditions apply. <Link href="/payment">See payment and insurance</Link>
            </p>
          </div>
        </section>
      )}

      {newsletter.show && <Newsletter newsletter={newsletter} />}

      <section className="section closing">
        <h2>{home.closingTitle}</h2>
        <Link href="/book" className="button">
          {bookPage.buttonLabel}
        </Link>
      </section>
    </>
  );
}
