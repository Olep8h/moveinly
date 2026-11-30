ALTER TABLE "account_settings" ALTER COLUMN "catalogue_market" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "account_settings" ADD COLUMN "getting_started_dismissed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "account_settings" ADD COLUMN "chose_from_catalogue" boolean DEFAULT false NOT NULL;