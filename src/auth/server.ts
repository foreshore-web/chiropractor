import "server-only";

import { createNeonAuth } from "@neon/auth/next/server";

import { env } from "@/lib/env";

let auth: ReturnType<typeof createNeonAuth> | undefined;
export function getAuth() {
  return (auth ??= createNeonAuth({
    baseUrl: env.authBaseUrl,
    cookies: { secret: env.authCookieSecret },
  }));
}

/**
 * The signed-in user, or null. Every page, action and route handler calls this itself;
 * proxy.ts only redirects. Pass the user id the page was loaded for to treat a different
 * signed-in user as signed out.
 */
export async function getUser(pageUserId?: string) {
  const { data, error } = await getAuth().getSession();
  if (error) console.warn("[auth] getSession failed", error.code);
  const user = data?.user ?? null;
  return pageUserId === undefined || user?.id === pageUserId ? user : null;
}
