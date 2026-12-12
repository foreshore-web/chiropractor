"use client";

import { useState } from "react";

import { acceptInvite } from "@/app/admin/actions";

export function Accept({ userId, token }: { userId: string; token: string }) {
  const [state, setState] = useState<"idle" | "busy" | "used" | "failed">("idle");
  return (
    <>
      <button
        type="button"
        className="button"
        disabled={state === "busy"}
        onClick={async () => {
          setState("busy");
          try {
            if (await acceptInvite(userId, token)) window.location.assign("/admin");
            else setState("used");
          } catch {
            setState("failed");
          }
        }}
      >
        Accept invite
      </button>
      <p role="alert" className={state === "used" || state === "failed" ? "notice" : undefined}>
        {state === "used" && "This link was already used or has expired. Ask for a new one."}
        {state === "failed" && "Couldn’t reach the server. Try again."}
      </p>
    </>
  );
}
