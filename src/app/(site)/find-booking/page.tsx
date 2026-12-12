import type { Metadata } from "next";

import { phoneLink } from "@/lib/site";
import { getSite } from "@/lib/site-data";

import { FindForm } from "./find-form";

export const metadata: Metadata = { title: "Find my booking" };

export default async function FindBooking() {
  const { clinic } = await getSite();
  const phone = phoneLink(clinic, clinic.phones[0].number);
  return (
    <div className="sign-in find">
      <h1>Find my booking</h1>
      <p>View, move or cancel a visit. Your booking number is in your confirmation email and on the page you saw after booking.</p>
      <FindForm />
      <p className="muted">
        No number? Call <a href={phone.href}>{phone.text}</a> and we will look it up.
      </p>
    </div>
  );
}
