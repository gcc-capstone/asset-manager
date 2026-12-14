CREATE SCHEMA "main";
--> statement-breakpoint
CREATE TYPE "main"."category" AS ENUM('Major', 'Minor');--> statement-breakpoint
CREATE TABLE "main"."outage" (
	"outage_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unit_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"type" text NOT NULL,
	"description" text,
	"flag" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"is_task_created" boolean DEFAULT false NOT NULL,
	"plant_id" uuid DEFAULT gen_random_uuid() NOT NULL,
	CONSTRAINT "outage_check" CHECK ("main"."outage"."end_date" >= "main"."outage"."start_date")
);
--> statement-breakpoint
CREATE TABLE "main"."task" (
	"task_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plant_id" uuid NOT NULL,
	"outage_id" uuid,
	"assignee_account_id" uuid,
	"title" text NOT NULL,
	"completed" boolean DEFAULT false NOT NULL,
	"due_date" date,
	"category" "main"."category",
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "main"."task" ADD CONSTRAINT "task_outage_id_fkey" FOREIGN KEY ("outage_id") REFERENCES "main"."outage"("outage_id") ON DELETE set null ON UPDATE no action;