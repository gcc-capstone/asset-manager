CREATE TABLE "dev"."outage_tags" (
	"outage_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "outage_tags_pkey" PRIMARY KEY("outage_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "dev"."outages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unit_id" uuid NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"type" text NOT NULL,
	"description" text NOT NULL,
	"flag" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "outages_dates_check" CHECK ("dev"."outages"."end_date" >= "dev"."outages"."start_date"),
	CONSTRAINT "outages_type_check" CHECK ("dev"."outages"."type" in ('Major', 'Minor'))
);
--> statement-breakpoint
CREATE TABLE "dev"."plants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dev"."tads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plant_id" uuid NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dev"."tag_maintenance_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"outage_id" uuid,
	"tag_id" uuid NOT NULL,
	"performed_on" date NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dev"."tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tad_id" uuid NOT NULL,
	"unit_id" uuid NOT NULL,
	"tag_number" text NOT NULL,
	"install_date" date NOT NULL,
	"last_maintenance_date" date,
	"maintenance_cycle" text
);
--> statement-breakpoint
CREATE TABLE "dev"."units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plant_id" uuid NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dev"."outage_tags" ADD CONSTRAINT "outage_tags_outage_id_fkey" FOREIGN KEY ("outage_id") REFERENCES "dev"."outages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev"."outage_tags" ADD CONSTRAINT "outage_tags_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "dev"."tags"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev"."outages" ADD CONSTRAINT "outages_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "dev"."units"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev"."plants" ADD CONSTRAINT "plants_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "dev"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev"."tads" ADD CONSTRAINT "tads_plant_id_fkey" FOREIGN KEY ("plant_id") REFERENCES "dev"."plants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev"."tag_maintenance_history" ADD CONSTRAINT "tag_maintenance_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "dev"."tags"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev"."tag_maintenance_history" ADD CONSTRAINT "tag_maintenance_outage_tag_fkey" FOREIGN KEY ("outage_id","tag_id") REFERENCES "dev"."outage_tags"("outage_id","tag_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev"."tags" ADD CONSTRAINT "tags_tad_id_fkey" FOREIGN KEY ("tad_id") REFERENCES "dev"."tads"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev"."tags" ADD CONSTRAINT "tags_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "dev"."units"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dev"."units" ADD CONSTRAINT "units_plant_id_fkey" FOREIGN KEY ("plant_id") REFERENCES "dev"."plants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "outage_tags_tag_id_idx" ON "dev"."outage_tags" USING btree ("tag_id");--> statement-breakpoint
CREATE INDEX "outages_unit_id_start_date_idx" ON "dev"."outages" USING btree ("unit_id","start_date");--> statement-breakpoint
CREATE INDEX "tag_maintenance_tag_id_performed_on_idx" ON "dev"."tag_maintenance_history" USING btree ("tag_id","performed_on");--> statement-breakpoint
CREATE UNIQUE INDEX "tags_unit_id_tag_number_key" ON "dev"."tags" USING btree ("unit_id","tag_number");--> statement-breakpoint
CREATE UNIQUE INDEX "units_plant_id_name_key" ON "dev"."units" USING btree ("plant_id","name");