import type { ReactNode } from "react";

// Shapes from Lucide (ISC licence). One size and stroke everywhere.
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const ArrowLeft = () => (
  <Icon>
    <path d="m12 19-7-7 7-7M19 12H5" />
  </Icon>
);

export const ArrowRight = () => (
  <Icon>
    <path d="M5 12h14m-7-7 7 7-7 7" />
  </Icon>
);

export const Calendar = () => (
  <Icon>
    <path d="M8 2v4m8-4v4M3 10h18" />
    <rect x="3" y="4" width="18" height="18" rx="2" />
  </Icon>
);

export const ArrowUp = () => (
  <Icon>
    <path d="m5 12 7-7 7 7M12 19V5" />
  </Icon>
);

export const ArrowDown = () => (
  <Icon>
    <path d="M12 5v14m7-7-7 7-7-7" />
  </Icon>
);

export const Trash = () => (
  <Icon>
    <path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m5 5v6m4-6v6" />
  </Icon>
);
