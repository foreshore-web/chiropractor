import { desc } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { site_versions } from "../db/schema";

import { defaults, type SectionKey, type SiteContent, siteSchema } from "./site-schema";

// Reads the saved website content. Also used by Neon Functions, so it must not import Next.js code.

export type Reader = Pick<NodePgDatabase, "select">;

type OldContent = {
  announcement?: { show?: boolean; text?: string; until?: string; list?: unknown };
  bookPage?: { confirmedText?: string };
  confirmation?: unknown;
};

/** Moves content saved in an older shape to where it lives now. */
function upgrade(saved: OldContent): Partial<SiteContent> {
  const { announcement, bookPage } = saved;
  const next: Record<string, unknown> = { ...saved };
  if (announcement && !announcement.list)
    next.announcement = {
      list: announcement.text
        ? [{ id: "first", text: announcement.text, from: "", until: announcement.until, visible: announcement.show }]
        : [],
    };
  if (bookPage?.confirmedText && !saved.confirmation)
    next.confirmation = {
      blocks: [
        { id: "first", kind: "text", text: bookPage.confirmedText, url: "", image: null, alt: "", embed: "", height: 320 },
      ],
    };
  return next as Partial<SiteContent>;
}

/** Fills in fields added to the code after the version was saved. */
export function readContent(saved: unknown): SiteContent {
  const content = upgrade(saved as OldContent);
  const merged = Object.fromEntries(
    Object.entries(defaults).map(([key, value]) => [key, { ...value, ...content[key as SectionKey] }]),
  );
  return siteSchema.parse(merged);
}

export async function latest(db: Reader): Promise<SiteContent & { version: number }> {
  const [row] = await db.select().from(site_versions).orderBy(desc(site_versions.id)).limit(1);
  return row ? { ...readContent(row.content), version: row.id } : { ...readContent({}), version: 0 };
}
