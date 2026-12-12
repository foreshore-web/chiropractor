"use client";

import { type FormEvent, useState } from "react";

import { authClient } from "@/auth/client";

export function SignInForm({ next }: { next: string }) {
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const email = String(values.get("email"));
    const password = String(values.get("password"));

    setPending(true);
    setMessage(null);
    try {
      const { error } = creating
        ? await authClient.signUp.email({ email, password, name: String(values.get("name")) })
        : await authClient.signIn.email({ email, password });
      if (error) {
        setMessage(error.message ?? "Something went wrong. Try again.");
        setPending(false);
        return;
      }
      // Full page load, so no state from a previous session survives.
      window.location.assign(next);
    } catch (error) {
      // The auth client throws on HTTP errors, such as a wrong password, with the status attached.
      const refused =
        error instanceof Error && "status" in error && Number(error.status) >= 400 && Number(error.status) < 500;
      setMessage(refused ? error.message : "Couldn't reach the server. Try again.");
      setPending(false);
    }
  }

  return (
    <>
      <h1>{creating ? "Create an account" : "Staff sign in"}</h1>
      <form onSubmit={submit}>
        {creating && (
          <label>
            Name
            <input name="name" autoComplete="name" required />
          </label>
        )}
        <label>
          Email
          <input type="email" name="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete={creating ? "new-password" : "current-password"}
            minLength={8}
            required
          />
        </label>
        {message && (
          <p role="alert" className="notice">
            {message}
          </p>
        )}
        <button type="submit" className="button" disabled={pending}>
          {creating ? "Create account" : "Sign in"}
        </button>
      </form>
      <button
        className="text-button"
        type="button"
        onClick={() => {
          setCreating(!creating);
          setMessage(null);
        }}
      >
        {creating ? "I already have an account" : "Create an account"}
      </button>
    </>
  );
}
