import type { Metadata } from "next";

import { MapLink } from "@/components/map-link";
import { opening_hours } from "@/db/schema";
import { getDb } from "@/lib/db";
import { fullAddress, phoneLink } from "@/lib/site";
import { getSite } from "@/lib/site-data";
import { formatMinutes, week } from "@/lib/time";

export const metadata: Metadata = { title: "Contact" };

export default async function Contact() {
  const [{ clinic, contactPage: page }, hours] = await Promise.all([
    getSite(),
    getDb().select().from(opening_hours),
  ]);
  const phone = phoneLink(clinic, clinic.phones[0].number);
  return (
    <>
      <section className="page-head">
        <h1>{page.title}</h1>
        <p className="lead">{fullAddress(clinic)}</p>
        <div className="actions">
          <MapLink address={fullAddress(clinic)} mapUrl={clinic.mapUrl} className="button">
            Get directions
          </MapLink>
          <a className="button secondary" href={phone.href}>
            Call {phone.text}
          </a>
        </div>
      </section>
      <section className="section split flush">
        <div>
          <h2>{page.hoursTitle}</h2>
          {page.hoursNote && <p className="muted">{page.hoursNote}</p>}
        </div>
        <table className="hours">
          <tbody>
            {week.map(([weekday, name]) => {
              const row = hours.find((hour) => hour.weekday === weekday);
              return (
                <tr key={weekday}>
                  <th scope="row">{name}</th>
                  <td>
                    {row ? `${formatMinutes(row.opens)} to ${formatMinutes(row.closes)}` : "Closed"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <section className="section split">
        <h2>{page.questionsTitle}</h2>
        <div className="stack">
          <p>
            Email <a href={`mailto:${clinic.emails[0].address}`}>{clinic.emails[0].address}</a>
          </p>
          {page.questionsText && <p>{page.questionsText}</p>}
        </div>
      </section>
      {clinic.details.map((item) => (
        <section key={item.title} className="section split">
          <h2>{item.title}</h2>
          <p className="prose">{item.text}</p>
        </section>
      ))}
      {(clinic.gstNumber || clinic.licenceNumber) && (
        <section className="section split">
          <h2>Clinic numbers</h2>
          <dl className="focus">
            {clinic.gstNumber && (
              <div>
                <dt>GST/HST number</dt>
                <dd>{clinic.gstNumber}</dd>
              </div>
            )}
            {clinic.licenceNumber && (
              <div>
                <dt>Licence number</dt>
                <dd>{clinic.licenceNumber}</dd>
              </div>
            )}
          </dl>
        </section>
      )}
    </>
  );
}
