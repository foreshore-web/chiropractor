import type { NextRequest } from "next/server";

import { getAuth } from "./auth/server";

let middleware: ReturnType<ReturnType<typeof getAuth>["middleware"]> | undefined;

export default function proxy(request: NextRequest) {
  // Server actions check the session themselves and return a typed result.
  if (request.headers.has("next-action")) return;
  middleware ??= getAuth().middleware({ loginUrl: "/auth/sign-in" });
  return middleware(request);
}

// Only the admin needs a session. Admin pages, routes and actions also check it themselves.
export const config = { matcher: ["/admin/:path*"] };
