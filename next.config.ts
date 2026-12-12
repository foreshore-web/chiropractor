import type { NextConfig } from "next";

const config: NextConfig = {
  turbopack: { root: import.meta.dirname },
  redirects: async () => [{ source: "/staff", destination: "/admin", permanent: false }],
  // How `pg` connects on Cloudflare. Next.js leaves these files out, since Node.js never loads them.
  outputFileTracingIncludes: { "/**": ["./node_modules/pg-cloudflare/{dist,esm}/*"] },
};

export default config;
