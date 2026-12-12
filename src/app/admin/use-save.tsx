"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { leaveSession } from "@/auth/session-lost";

import type { AdminResult } from "./actions";

type Message = { text: string; bad: boolean };

/** Runs an admin write, shows the outcome and reloads the server data. */
export function useSave() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  async function save(
    write: () => Promise<AdminResult>,
    describe: (result: AdminResult) => string,
  ): Promise<AdminResult | null> {
    setBusy(true);
    setMessage(null);
    try {
      const result = await write();
      if (!result.ok && result.reason === "SIGNED_OUT") {
        leaveSession();
        return null;
      }
      setMessage({ text: describe(result), bad: !result.ok });
      if (result.ok) router.refresh();
      return result;
    } catch {
      setMessage({ text: "Couldn’t reach the server. Try again.", bad: true });
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { busy, message, setMessage, save };
}

/** Outcome of the last save. Always in the page, so screen readers announce changes. */
export function Status({ message }: { message: Message | null }) {
  return (
    <p role="status" className={message?.bad ? "save-status bad" : "save-status"}>
      {message?.text}
    </p>
  );
}
