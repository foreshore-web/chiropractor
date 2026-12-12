// Usage: npm run staff:add -- someone@example.com (they must have created an account first)
import { config } from "dotenv";
import pg from "pg";

config({ path: [".env.local", ".env"], quiet: true });

const email = process.argv[2]?.toLowerCase();
if (!email) {
  console.error("Usage: npm run staff:add -- someone@example.com");
  process.exit(1);
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
await client.connect();
const { rowCount } = await client.query(
  `INSERT INTO staff (user_id) SELECT id FROM neon_auth."user" WHERE lower(email) = $1
   ON CONFLICT (user_id) DO UPDATE SET user_id = excluded.user_id`,
  [email],
);
await client.end();
console.log(rowCount ? `${email} can now open /admin` : `No account for ${email}. Sign up first.`);
process.exit(rowCount ? 0 : 1);
