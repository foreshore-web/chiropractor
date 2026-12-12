import type { Metadata } from "next";
import Link from "next/link";

import { formatPrice, groupServices } from "@/lib/site";
import { getSite } from "@/lib/site-data";

export const metadata: Metadata = { title: "Services" };

export default async function Services() {
  const { services, servicesPage: page } = await getSite();
  return (
    <>
      <section className="page-head">
        <h1>{page.title}</h1>
        {page.lead && <p className="lead">{page.lead}</p>}
      </section>
      {page.techniques.length > 0 && (
        <section className="section split flush">
          <h2>{page.techniquesTitle}</h2>
          <dl className="focus">
            {page.techniques.map((item) => (
              <div key={item.title}>
                <dt>{item.title}</dt>
                <dd>{item.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section className="section split">
        <div>
          <h2>{page.visitsTitle}</h2>
          {page.visitsNote && <p className="muted">{page.visitsNote}</p>}
        </div>
        <div className="visit-groups">
          {groupServices(services.list.filter((item) => item.visible)).map((group) => (
            <section key={group.name}>
              <h3>{group.name}</h3>
              <ul className="plain visit-list">
                {group.visits.map((visit) => (
                  <li key={visit.id}>
                    <div>
                      <h4>{visit.name}</h4>
                      <p>{visit.summary}</p>
                    </div>
                    <span className="visit-facts">
                      <span>{visit.minutes} min</span>
                      {services.showPrices && <span>{formatPrice(visit.price, true) ?? "To confirm"}</span>}
                    </span>
                    <Link href={`/book?visit=${visit.id}`} className="button secondary small">
                      Book<span className="sr-only"> {visit.name.toLowerCase()}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
    </>
  );
}
