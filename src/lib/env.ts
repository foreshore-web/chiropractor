import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run \`neon env pull\` (see README).`);
  return value;
}

// Read on first use, not at import: `next build` loads modules without runtime secrets.
export const env = {
  get databaseUrl() {
    return required("DATABASE_URL");
  },
  get authBaseUrl() {
    return required("NEON_AUTH_BASE_URL");
  },
  get authCookieSecret() {
    return required("NEON_AUTH_COOKIE_SECRET");
  },
  get realtimeUrl() {
    return required("NEON_REALTIME_URL");
  },
  get realtimeSecret() {
    return required("NEON_REALTIME_SECRET");
  },
};
