import "server-only";

import { eq, lt, sql } from "drizzle-orm";
import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";
import { cache } from "react";

import { site_versions } from "@/db/schema";

import { getDb } from "./db";
import { latest, readContent, type Reader } from "./site-content";
import type { SiteContent } from "./site-schema";

const KEEP_VERSIONS = 100;

/** The live website content. Read once per request. */
export const getSite = cache(() => latest(getDb()));

async function readVersion(db: Reader, version: number): Promise<SiteContent | null> {
  if (version === 0) return readContent({});
  const [row] = await db.select().from(site_versions).where(eq(site_versions.id, version));
  return row ? readContent(row.content) : null;
}

type Change = (current: SiteContent, read: (version: number) => Promise<SiteContent | null>) =>
  | Promise<SiteContent | null>
  | SiteContent
  | null;

/** Publishes a new version, one save at a time. Return null from `change` to publish nothing. */
export async function publish(note: string, savedBy: string, change: Change): Promise<number | null> {
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('site_versions'))`);
    const { version: _, ...current } = await latest(tx);
    const next = await change(current, (version) => readVersion(tx, version));
    if (!next) return null;
    const [row] = await tx
      .insert(site_versions)
      .values({ content: next, note, saved_by: savedBy })
      .returning({ id: site_versions.id });
    await tx.delete(site_versions).where(lt(site_versions.id, row.id - KEEP_VERSIONS));
    return row.id;
  });
}

// Images. Replaced files stay in the bucket, so restoring an old version brings its images back.
const create = () => new Files({ adapter: neon({ bucket: "uploads" }) });
let files: ReturnType<typeof create> | undefined;
export const getFiles = () => (files ??= create());

export const imageBase = () => `${process.env.AWS_ENDPOINT_URL_S3}/uploads/`;
export const imageUrl = (key: string | null) => (key ? imageBase() + key : null);
