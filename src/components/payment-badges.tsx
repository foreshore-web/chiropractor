import type { paymentMethods } from "@/lib/site-schema";

type Method = (typeof paymentMethods)[number];

const text = { textAnchor: "middle", fontFamily: "Arial, Helvetica, sans-serif" } as const;

// Simple drawn marks, like the stickers at a till.
const marks: Record<Method, { label: string; mark: React.ReactNode }> = {
  visa: {
    label: "Visa",
    mark: (
      <text x="26" y="21.5" {...text} fontSize="14" fontWeight="900" fontStyle="italic" fill="#1a1f71">
        VISA
      </text>
    ),
  },
  mastercard: {
    label: "Mastercard",
    mark: (
      <>
        <circle cx="21" cy="16" r="8.5" fill="#eb001b" />
        <circle cx="31" cy="16" r="8.5" fill="#f79e1b" />
        <path d="M26 9.13a8.5 8.5 0 0 1 0 13.74 8.5 8.5 0 0 1 0-13.74z" fill="#ff5f00" />
      </>
    ),
  },
  amex: {
    label: "American Express",
    mark: (
      <>
        <rect x="4" y="5" width="44" height="22" rx="3" fill="#2e77bc" />
        <text x="26" y="20" {...text} fontSize="11" fontWeight="900" fill="#fff">
          AMEX
        </text>
      </>
    ),
  },
  debit: {
    label: "Debit",
    mark: (
      <text x="26" y="20" {...text} fontSize="11" fontWeight="700" fill="#0e1726">
        Debit
      </text>
    ),
  },
  cash: {
    label: "Cash",
    mark: (
      <text x="26" y="20" {...text} fontSize="11" fontWeight="700" fill="#0e1726">
        Cash
      </text>
    ),
  },
};

export function PaymentBadges({ methods }: { methods: Method[] }) {
  return (
    <ul className="plain badges" aria-label="Payment methods we accept">
      {methods.map((method) => (
        <li key={method}>
          <svg viewBox="0 0 52 32" role="img" aria-label={marks[method].label}>
            <rect x="0.5" y="0.5" width="51" height="31" rx="5" fill="#fff" stroke="#c9d1dc" />
            {marks[method].mark}
          </svg>
        </li>
      ))}
    </ul>
  );
}
