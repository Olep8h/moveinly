ALTER TABLE "ai_generations" ADD COLUMN "rooms" integer;--> statement-breakpoint
ALTER TABLE "ai_generations" ADD COLUMN "openings" integer;--> statement-breakpoint
ALTER TABLE "ai_generations" ADD COLUMN "warnings" text[];