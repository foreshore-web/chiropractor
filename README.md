# Movement Vault booking site

Website with online booking for Movement Vault Chiropractic & Wellness in Halifax. Patients open, move or cancel a visit with their email address and booking number.

Clinic staff edit the website at `/admin`: texts, images, services, prices, team, contact details, payment, social links and opening hours. They also see bookings, block time, pause online booking and design the confirmation message there. Each person's access can be limited to chosen areas (`src/lib/areas.ts`). Every content change is kept as a version that can be restored.

Some prices are missing and the opening hours are samples until the clinic fills them in.

Every booking opens or joins a patient file, kept for the office only at `/admin/patients`. Notes are never deleted, and the file records who opened or changed it. The fields are in `src/lib/patient-schema.ts` and `src/app/admin/patients/form-fields.ts`.

The newsletter form only collects addresses for now.

Some settings stay in code on purpose: `SEARCH_ENGINES` (off until launch) and `MADE_BY_URL` (the "Made by" link in the footer) in `src/lib/site.ts`, and the time zone in `src/lib/time.ts`.

To add an editable field, add it to `siteSchema` and `defaults` in `src/lib/site-schema.ts`, then to the form in `src/app/admin/sections.ts`.

Built with Next.js on Neon:

| Neon service | Used for | Code |
| --- | --- | --- |
| Postgres | Bookings, hours, blocked time, website content, newsletter sign-ups, patient files and the emails to send. A constraint makes overlapping bookings impossible | `src/db/schema.ts`, `src/lib/openings.ts`, `src/lib/site-data.ts`, `drizzle/` |
| Auth | Admin sign-in. Patients book without an account | `src/auth/`, `src/lib/staff.ts` |
| Realtime | Live bookings and calendar in the admin | `src/app/admin/use-schedule.ts` |
| Object Storage | Logo and photos in the public `uploads` bucket | `src/app/api/admin/images/route.ts` |
| Functions | `summary`: staff visit counts. `reminders`: runs every hour, sends reminders and retries failed emails | `src/functions/` |

## Setup

```bash
npm install
neon link                                  # choose the project; writes .env.local
neon checkout dev --create --env .env.local  # work away from production
echo "NEON_AUTH_COOKIE_SECRET=$(openssl rand -base64 32)" >> .env.local
npm run db:migrate
npm run dev
```

To open `/admin` the first time, create an account at `/auth/sign-in`, then run `npm run staff:add -- you@example.com`. After that, invite others from Access in the admin.

After changing `neon.ts`, the function, or code it imports, run `neon deploy --env .env.local --update-existing`. After changing the schema, run `npm run db:generate` and then `npm run db:migrate`.

## Emails

Bookings, changes, cancellations and reminders wait in the `emails` table (`src/lib/mail.ts`). The website sends them right away, and the `reminders` function sends reminders and retries. Until these settings are in `.env.local`, nothing is sent:

```bash
SMTP_HOST=smtp.gmail.com          # any mail service that offers SMTP works
SMTP_PORT=465                     # or 587
SMTP_USER=clinic@example.com
SMTP_PASSWORD=...                 # for Gmail: an app password, not the normal one
EMAIL_FROM=clinic@example.com     # optional, SMTP_USER by default
APP_URL=http://localhost:3000     # the website's address, used in links. Change it at launch
```

Then run `neon deploy --env .env.local --update-existing`, so the function gets them too, and restart the website. Send yourself a test from Emails in the admin. The texts are edited there as well.

## Cloudflare

The site runs as a Cloudflare Worker through [OpenNext](https://opennext.js.org/cloudflare) (`wrangler.jsonc`, `open-next.config.ts`). It needs the Workers Paid plan: a page takes more than the 10 ms of CPU the free plan allows.

Deploy from GitHub, not from a computer: a build on a computer copies the values in `.env.local` into the Worker. In the Cloudflare dashboard, create a Worker named `movement-vault` from the repository, with these settings:

| Setting | Value |
| --- | --- |
| Build command | `npx opennextjs-cloudflare build` |
| Deploy command | `npx opennextjs-cloudflare deploy` |

Then add these under the Worker's Settings, Variables and Secrets, with the values of the Neon branch that holds the live data:

| Type | Names |
| --- | --- |
| Secret | `DATABASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `NEON_REALTIME_SECRET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `SMTP_PASSWORD` |
| Text | `NEON_AUTH_BASE_URL`, `NEON_REALTIME_URL`, `NEON_BRANCH_ID`, `NEON_FUNCTION_HOST_SUFFIX`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `EMAIL_FROM`, `APP_URL` |

Make a new `NEON_AUTH_COOKIE_SECRET` with `openssl rand -base64 32`. Let the live address sign in with `neon neon-auth domain add https://the-address --branch <branch>`.
