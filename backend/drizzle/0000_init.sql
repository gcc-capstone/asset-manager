CREATE SCHEMA "dev";
--> statement-breakpoint
CREATE TABLE "dev"."accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"role" text NOT NULL,
	"plant_id" uuid,
	"contact_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dev"."companies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"primary_contact_id" uuid NOT NULL,
	CONSTRAINT "company_name_key" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "dev"."contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"phone" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dev"."tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"outage_id" uuid NOT NULL,
	"assignee_id" uuid,
	"title" text,
	"is_completed" smallint NOT NULL,
	"due_date" date NOT NULL,
	"category" text,
	"description" text
);
--> statement-breakpoint
ALTER TABLE "dev"."accounts" ADD CONSTRAINT "accounts_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "dev"."contacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev"."companies" ADD CONSTRAINT "companies_primary_contact_id_fkey" FOREIGN KEY ("primary_contact_id") REFERENCES "dev"."contacts"("id") ON DELETE no action ON UPDATE no action;