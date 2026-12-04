CREATE TABLE "funnel_weeks" (
	"week" text NOT NULL,
	"name" text NOT NULL,
	"accounts" integer NOT NULL,
	"frozen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "funnel_weeks_week_name_pk" PRIMARY KEY("week","name")
);
