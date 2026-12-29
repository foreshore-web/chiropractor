import type { ReactNode } from "react";

import type { SiteContent } from "@/lib/site-schema";

type Social = SiteContent["social"];

const platforms: Record<Social["list"][number]["platform"], { label: string; icon: ReactNode }> = {
  facebook: {
    label: "Facebook",
    icon: <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />,
  },
  instagram: {
    label: "Instagram",
    icon: (
      <>
        <rect x="2" y="2" width="20" height="20" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <path d="M17.5 6.5h.01" />
      </>
    ),
  },
  x: { label: "X", icon: <path d="M4 4l11.7 16H20L8.3 4zM4 20l6.8-7.3M13.2 11.1 20 4" /> },
  tiktok: { label: "TikTok", icon: <path d="M9 12a4 4 0 1 0 4 4V3a6 6 0 0 0 6 6" /> },
  youtube: {
    label: "YouTube",
    icon: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="4" />
        <path d="m10 15 5-3-5-3z" />
      </>
    ),
  },
  linkedin: {
    label: "LinkedIn",
    icon: (
      <>
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2z" />
        <circle cx="4" cy="4" r="2" />
      </>
    ),
  },
  website: {
    label: "Website",
    icon: (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M2 12h20M12 2a15.3 15.3 0 0 1 0 20 15.3 15.3 0 0 1 0-20z" />
      </>
    ),
  },
};

export function SocialLinks({ social }: { social: Social }) {
  if (social.list.length === 0) return null;
  return (
    <p className={social.asIcons ? "social icons" : "social"}>
      {social.list.map(({ platform, url }) => {
        const { label, icon } = platforms[platform];
        return (
          <a key={`${platform} ${url}`} href={url} rel="noreferrer" aria-label={social.asIcons ? label : undefined}>
            {social.asIcons ? (
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {icon}
              </svg>
            ) : (
              label
            )}
          </a>
        );
      })}
    </p>
  );
}
