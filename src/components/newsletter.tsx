"use client";

import { type FormEvent, useState } from "react";

import { signUp } from "@/app/(site)/newsletter-action";
import type { SiteContent } from "@/lib/site-schema";

export function Newsletter({ newsletter }: { newsletter: SiteContent["newsletter"] }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">("idle");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    setState("busy");
    try {
      setState((await signUp(email)) ? "done" : "failed");
    } catch {
      setState("failed");
    }
  }

  return (
    <section className="section split newsletter">
      <div>
        <h2>{newsletter.title}</h2>
        {newsletter.text && <p>{newsletter.text}</p>}
      </div>
      {state === "done" ? (
        <p role="status" className="lead">
          {newsletter.thanks}
        </p>
      ) : (
        <form onSubmit={submit}>
          <label>
            Email
            <span className="newsletter-row">
              <input name="email" type="email" autoComplete="email" maxLength={200} required />
              <button type="submit" className="button" disabled={state === "busy"}>
                {newsletter.buttonLabel}
              </button>
            </span>
          </label>
          <p className="muted">{newsletter.consent}</p>
          {state === "failed" && (
            <p role="alert" className="notice">
              That didn’t work. Check the address and try again.
            </p>
          )}
        </form>
      )}
    </section>
  );
}
