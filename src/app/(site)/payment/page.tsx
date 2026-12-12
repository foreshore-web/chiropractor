import type { Metadata } from "next";

import { PaymentBadges } from "@/components/payment-badges";
import { getSite } from "@/lib/site-data";

export const metadata: Metadata = { title: "Payment and insurance" };

export default async function Payment() {
  const { payment } = await getSite();
  return (
    <>
      <section className="page-head">
        <h1>{payment.title}</h1>
        {payment.lead && <p className="lead">{payment.lead}</p>}
      </section>
      <section className="section split flush">
        <h2>{payment.payTitle}</h2>
        <div className="stack">
          <PaymentBadges methods={payment.methods} />
          {payment.payText && <p>{payment.payText}</p>}
        </div>
      </section>
      {payment.directBilling && (
        <section className="section split">
          <h2>{payment.insuranceTitle}</h2>
          <div className="stack">
            <p className="lead">{payment.insuranceText}</p>
            {payment.bring.length > 0 && (
              <div>
                <h3>{payment.bringTitle}</h3>
                <ul className="bring">
                  {payment.bring.map((item) => (
                    <li key={item.text}>{item.text}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="muted">{payment.conditions}</p>
          </div>
        </section>
      )}
    </>
  );
}
