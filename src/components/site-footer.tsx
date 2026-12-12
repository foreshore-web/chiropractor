import Link from "next/link";

import { fullAddress, MADE_BY_URL, phoneLink } from "@/lib/site";
import type { SiteContent } from "@/lib/site-schema";
import { clinicDay } from "@/lib/time";

import { MapLink } from "./map-link";
import { PaymentBadges } from "./payment-badges";
import { SocialLinks } from "./social-links";

export function SiteFooter({ site }: { site: SiteContent }) {
  const { clinic, payment, social } = site;
  const numbers = clinic.showNumbers && [
    clinic.gstNumber && `GST/HST ${clinic.gstNumber}`,
    clinic.licenceNumber && `Licence ${clinic.licenceNumber}`,
  ].filter(Boolean).join(", ");
  return (
    <footer className="site-footer">
      <div>
        <strong>{clinic.name}</strong>
        <MapLink address={fullAddress(clinic)} mapUrl={clinic.mapUrl}>
          {fullAddress(clinic)}
        </MapLink>
        <SocialLinks social={social} />
      </div>
      <div>
        {clinic.phones.map((phone) => {
          const { href, text } = phoneLink(clinic, phone.number);
          return (
            <span key={phone.number}>
              {phone.label && `${phone.label}: `}
              <a href={href}>{text}</a>
            </span>
          );
        })}
        {clinic.emails.map((email) => (
          <span key={email.address}>
            {email.label && `${email.label}: `}
            <a href={`mailto:${email.address}`}>{email.address}</a>
          </span>
        ))}
      </div>
      <div>
        <PaymentBadges methods={payment.methods} />
        {payment.directBilling && <Link href="/payment">Direct insurance billing, conditions apply</Link>}
      </div>
      <div>
        <Link href="/find-booking">Find my booking</Link>
        <Link href="/admin">Admin</Link>
      </div>
      <div className="footer-end">
        <span>
          © {clinicDay(new Date()).slice(0, 4)} - {clinic.name}
        </span>
        {numbers && <span>{numbers}</span>}
        <span>
          Made by {MADE_BY_URL ? <a href={MADE_BY_URL}>Foreshore web</a> : "Foreshore web"}
        </span>
      </div>
    </footer>
  );
}
