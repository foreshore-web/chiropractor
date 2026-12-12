import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Pages are rendered on every visit, so no cache storage is set up.
export default defineCloudflareConfig();
