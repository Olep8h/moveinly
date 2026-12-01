ALTER TABLE "catalogue_products" ADD COLUMN "images" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "catalogue_products" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "catalogue_products" ADD COLUMN "params" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "catalogue_products" ADD COLUMN "seats" smallint;--> statement-breakpoint
ALTER TABLE "catalogue_products" ADD COLUMN "seats_source" text;--> statement-breakpoint
ALTER TABLE "catalogue_products" ADD COLUMN "mattress_width" smallint;