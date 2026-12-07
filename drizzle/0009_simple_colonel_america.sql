CREATE TABLE "ai_access" (
	"owner_id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"note" text,
	"status" text DEFAULT 'requested' NOT NULL,
	"granted" integer DEFAULT 0 NOT NULL,
	"used" integer DEFAULT 0 NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	CONSTRAINT "ai_access_status_check" CHECK ("ai_access"."status" in ('requested', 'approved', 'rejected', 'revoked')),
	CONSTRAINT "ai_access_used_check" CHECK ("ai_access"."used" >= 0 and "ai_access"."used" <= "ai_access"."granted")
);
--> statement-breakpoint
CREATE TABLE "ai_generations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"status" text NOT NULL,
	"model" text NOT NULL,
	"input_tokens" integer,
	"output_tokens" integer,
	"cost_micro_usd" integer,
	"result_key" text,
	"error" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "ai_access_requested_at_idx" ON "ai_access" USING btree ("requested_at");--> statement-breakpoint
CREATE INDEX "ai_generations_owner_idx" ON "ai_generations" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "ai_generations_started_at_idx" ON "ai_generations" USING btree ("started_at");