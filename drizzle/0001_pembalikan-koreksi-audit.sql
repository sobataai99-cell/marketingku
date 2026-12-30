CREATE TABLE "audit_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"entity" text NOT NULL,
	"entity_id" integer NOT NULL,
	"action" text NOT NULL,
	"from_value" text DEFAULT '' NOT NULL,
	"to_value" text DEFAULT '' NOT NULL,
	"amount" integer DEFAULT 0 NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"actor" text DEFAULT '' NOT NULL,
	"detail" text DEFAULT '' NOT NULL,
	"idempotency_key" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "campaign_expenses" ADD COLUMN "correction_of_id" integer;--> statement-breakpoint
ALTER TABLE "campaign_expenses" ADD COLUMN "snapshot_amount" integer;--> statement-breakpoint
ALTER TABLE "quotes" ADD COLUMN "prev_value" integer;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "audit_logs_idempotency_key_idx" ON "audit_logs" ("idempotency_key") WHERE "idempotency_key" IS NOT NULL;
