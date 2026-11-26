CREATE TABLE "catalogue_imports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone NOT NULL,
	"complete" boolean NOT NULL,
	"seen" integer NOT NULL,
	"created" integer NOT NULL,
	"changed" integer NOT NULL,
	"removed" integer NOT NULL,
	"unmapped" integer NOT NULL,
	"without_size" integer NOT NULL,
	"unreadable" integer NOT NULL,
	"suspicious" boolean NOT NULL,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "catalogue_page_sizes" (
	"product_id" text PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"width" integer,
	"depth" integer,
	"height" integer,
	"length" integer,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"fetched_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "catalogue_products" (
	"id" text PRIMARY KEY NOT NULL,
	"shop" text NOT NULL,
	"market" text NOT NULL,
	"group_id" text,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"image_url" text,
	"price" integer NOT NULL,
	"currency" text NOT NULL,
	"available" boolean NOT NULL,
	"delivery_days" integer,
	"kind" text NOT NULL,
	"shop_category" text NOT NULL,
	"width" integer,
	"depth" integer,
	"height" integer,
	"size_sources" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"colour" text,
	"materials" text[] DEFAULT '{}'::text[] NOT NULL,
	"style" text,
	"second_style" text,
	"palette" text,
	"tag_materials" text[] DEFAULT '{}'::text[] NOT NULL,
	"tag_source" text,
	"first_seen_at" timestamp with time zone NOT NULL,
	"last_seen_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"removed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "catalogue_products_search_idx" ON "catalogue_products" USING btree ("market","kind","available") WHERE "catalogue_products"."removed_at" is null;--> statement-breakpoint
CREATE INDEX "catalogue_products_group_idx" ON "catalogue_products" USING btree ("group_id");