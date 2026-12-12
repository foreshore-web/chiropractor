import { changeReasons } from "@/lib/site";

/** Asks why, when a patient changes or cancels. Read the answer with readReason. */
export function ReasonFields({ label }: { label: string }) {
  return (
    <>
      <label>
        {label}
        <select name="reason" defaultValue="" required>
          <option value="" disabled>
            Pick a reason
          </option>
          {changeReasons.map((reason) => (
            <option key={reason}>{reason}</option>
          ))}
        </select>
      </label>
      <label>
        Tell us more, if you like
        <textarea name="reason-details" rows={2} maxLength={500} />
      </label>
    </>
  );
}

export const readReason = (values: FormData) => ({
  choice: values.get("reason") as (typeof changeReasons)[number],
  details: String(values.get("reason-details")),
});
