CREATE TABLE "guest_counts" (
	"day" date NOT NULL,
	"step" text NOT NULL,
	"locale" text NOT NULL,
	"phone" boolean NOT NULL,
	"visits" integer NOT NULL,
	CONSTRAINT "guest_counts_day_step_locale_phone_pk" PRIMARY KEY("day","step","locale","phone")
);
