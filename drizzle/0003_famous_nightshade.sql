CREATE TABLE "account_settings" (
	"owner_id" text PRIMARY KEY NOT NULL,
	"catalogue_market" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "catalogue_products" ADD COLUMN "old_price" integer;