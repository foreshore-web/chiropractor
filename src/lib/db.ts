import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { env } from "./env";

const create = () => {
  const pool = new Pool({ connectionString: env.databaseUrl, max: 5 });
  // Without a listener, an idle disconnect (scale to zero) would crash the process.
  pool.on("error", (error) => console.warn("[db] idle client error", error.message));
  return drizzle(pool);
};
type Db = ReturnType<typeof create>;

const onCloudflare = globalThis.navigator?.userAgent === "Cloudflare-Workers";
let shared: Db | undefined;
// Cloudflare closes a connection with the request that opened it, so each request has its own pool.
const perRequest = new WeakMap<object, Db>();

export function getDb(): Db {
  if (!onCloudflare) return (shared ??= create());
  const { ctx } = getCloudflareContext();
  const db = perRequest.get(ctx) ?? create();
  perRequest.set(ctx, db);
  return db;
}
