CREATE SCHEMA "forma";
--> statement-breakpoint
CREATE TABLE "forma"."profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text,
	"sex" text,
	"birth_year" smallint,
	"height_cm" smallint,
	"weight_kg" numeric(5, 1),
	"activity" text,
	"regime" text,
	"training_days" smallint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
