"use client";

import { useState } from "react";

import { authClient } from "@/auth/client";
import { leaveSession } from "@/auth/session-lost";

export function SignOut() {
  const [state, setState] = useState<"idle" | "pending" | "failed">("idle");

  async function signOut() {
    setState("pending");
    try {
      const { error } = await authClient.signOut();
      if (error) throw error;
      leaveSession();
    } catch {
      setState("failed");
    }
  }

  return (
    <button
      className="button secondary small"
      type="button"
      onClick={signOut}
      disabled={state === "pending"}
    >
      {state === "failed" ? "Didn’t work, try again" : "Sign out"}
    </button>
  );
}
