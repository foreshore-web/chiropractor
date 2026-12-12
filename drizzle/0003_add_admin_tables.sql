CREATE TABLE "site_versions" (
	"id" serial PRIMARY KEY NOT NULL,
	"content" jsonb NOT NULL,
	"note" text NOT NULL,
	"saved_by" text NOT NULL,
	"saved_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "staff_invites" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "time_blocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	CONSTRAINT "time_blocks_valid_range" CHECK ("time_blocks"."ends_at" > "time_blocks"."starts_at")
);
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "visit_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
-- Bookings made before this column existed take the name their service had.
UPDATE "bookings" SET "visit_name" = "names"."name" FROM (VALUES
	('first-visit', 'Initial assessment and treatment'),
	('follow-up', 'Chiropractic treatment'),
	('treatment-acupuncture', 'Chiropractic treatment and acupuncture'),
	('treatment-extended', 'Extended chiropractic treatment'),
	('reassessment', 'Reassessment and treatment'),
	('virtual-first-visit', 'Initial virtual visit'),
	('virtual-follow-up', 'Virtual treatment'),
	('phone-consultation', 'Phone consultation')
) AS "names" ("id", "name") WHERE "bookings"."visit" = "names"."id";
--> statement-breakpoint
UPDATE "bookings" SET "visit_name" = "visit" WHERE "visit_name" = '';
--> statement-breakpoint
-- A closed day becomes a block from midnight to midnight, clinic time.
INSERT INTO "time_blocks" ("starts_at", "ends_at", "reason")
SELECT "day"::date::timestamp AT TIME ZONE 'America/Halifax', ("day"::date + 1)::timestamp AT TIME ZONE 'America/Halifax', 'Closed' FROM "closed_days";
