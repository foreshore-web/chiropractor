"use client";

import { restoreVersion } from "../actions";
import { Status, useSave } from "../use-save";

/** Needs no confirmation: restoring adds a version, so it can be undone the same way. */
export function Restore({ userId, version }: { userId: string; version: number }) {
  const { busy, message, save } = useSave();
  return (
    <span className="confirm">
      <Status message={message} />
      <button
        type="button"
        className="button secondary small"
        disabled={busy}
        onClick={() =>
          save(
            () => restoreVersion(userId, version),
            (result) => (result.ok ? "Restored" : "Couldn’t restore it. Try again."),
          )
        }
      >
        Restore<span className="sr-only"> {version === 0 ? "the starting content" : `version ${version}`}</span>
      </button>
    </span>
  );
}
