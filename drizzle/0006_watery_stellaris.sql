CREATE TABLE "catalogue_style_scores" (
	"picture_key" text NOT NULL,
	"kind" text NOT NULL,
	"model" text NOT NULL,
	"status" text NOT NULL,
	"raw" real[],
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone,
	"scored_at" timestamp with time zone,
	CONSTRAINT "catalogue_style_scores_picture_key_kind_model_pk" PRIMARY KEY("picture_key","kind","model")
);
--> statement-breakpoint
CREATE TABLE "catalogue_style_stats" (
	"model" text PRIMARY KEY NOT NULL,
	"mean" real[] NOT NULL,
	"sd" real[] NOT NULL,
	"k" real NOT NULL,
	"pictures" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "catalogue_products" ADD COLUMN "picture_key" text;--> statement-breakpoint
CREATE INDEX "catalogue_products_picture_idx" ON "catalogue_products" USING btree ("picture_key");--> statement-breakpoint
DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'catalogue_writer') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON catalogue_style_scores, catalogue_style_stats TO catalogue_writer;
  END IF;
END $$;
