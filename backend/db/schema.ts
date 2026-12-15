/**
 * Source of truth for the tables in the `dev` Postgres schema.
 * See README.md for commands to update/reset the database.
 */

import { boolean, check, date, foreignKey, index, pgSchema, primaryKey, smallint, text, timestamp, unique, uniqueIndex, uuid }
    from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const dev = pgSchema("dev")

export const contacts = dev.table(
    "contacts",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        name: text("name").notNull(),
        email: text("email"),
        phone: text("phone").notNull(),
    },
)

export const companies = dev.table(
    "companies",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        name: text("name").notNull(),
        primaryContactId: uuid("primary_contact_id").notNull(),
    },
    (t) => [
        unique("company_name_key").on(t.name),
        foreignKey({
            name: "companies_primary_contact_id_fkey",
            columns: [t.primaryContactId],
            foreignColumns: [contacts.id],
        }),
    ],
)

export const accounts = dev.table(
    "accounts",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        role: text("role").notNull(),
        // No foreign key yet: there is no plants table
        plantId: uuid("plant_id"),
        contactId: uuid("contact_id").notNull(),
    },
    (t) => [
        foreignKey({
            name: "accounts_contact_id_fkey",
            columns: [t.contactId],
            foreignColumns: [contacts.id],
        }),
    ],
)

export const tasks = dev.table(
    "tasks",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        // No foreign keys yet: there is no outages table, and assignee_id isn't linked to a table
        outageId: uuid("outage_id").notNull(),
        assigneeId: uuid("assignee_id"),
        title: text("title"),
        // 0 = open, 1 = completed
        isCompleted: smallint("is_completed").notNull(),
        dueDate: date("due_date").notNull(),
        category: text("category"),
        description: text("description"),
    },
)

export const plants = dev.table(
    "plants",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        companyId: uuid("company_id").notNull(),
        name: text("name").notNull(),
    },
    (t) => [
        foreignKey({ name: "plants_company_id_fkey", columns: [t.companyId], foreignColumns: [companies.id] }),
    ],
)

export const units = dev.table(
    "units",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        plantId: uuid("plant_id").notNull(),
        name: text("name").notNull(),
    },
    (t) => [
        uniqueIndex("units_plant_id_name_key").on(t.plantId, t.name),
        foreignKey({ name: "units_plant_id_fkey", columns: [t.plantId], foreignColumns: [plants.id] }),
    ],
)

// Top Assembly Drawing: the design that installed tags (valves) are built from
export const tads = dev.table(
    "tads",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        plantId: uuid("plant_id").notNull(),
        name: text("name").notNull(),
    },
    (t) => [
        foreignKey({ name: "tads_plant_id_fkey", columns: [t.plantId], foreignColumns: [plants.id] }),
    ],
)

// A tag is one installed valve: built from a TAD and located on a unit
export const tags = dev.table(
    "tags",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        tadId: uuid("tad_id").notNull(),
        unitId: uuid("unit_id").notNull(),
        tagNumber: text("tag_number").notNull(),          // e.g. 7SGG-PCV-0004
        installDate: date("install_date").notNull(),
        lastMaintenanceDate: date("last_maintenance_date"),
        maintenanceCycle: text("maintenance_cycle"),
    },
    (t) => [
        uniqueIndex("tags_unit_id_tag_number_key").on(t.unitId, t.tagNumber),
        foreignKey({ name: "tags_tad_id_fkey", columns: [t.tadId], foreignColumns: [tads.id] }),
        foreignKey({ name: "tags_unit_id_fkey", columns: [t.unitId], foreignColumns: [units.id] }),
    ],
)

export const outageTypes = ["Major", "Minor"] as const

export const outages = dev.table(
    "outages",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        unitId: uuid("unit_id").notNull(),
        startDate: date("start_date").notNull(),
        endDate: date("end_date").notNull(),
        type: text("type", { enum: outageTypes }).notNull(),
        description: text("description").notNull(),
        flag: text("flag"),
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
        // Set to true by the outagetasks job (cron/outage-tasks.ts) once it has created the outage's "Prepare for outage" task
        isTaskCreated: boolean("is_task_created").notNull().default(false),
        // The plant of the outage's unit. POST /outages (api/outages.ts) copies it from units.plant_id.
        plantId: uuid("plant_id").notNull(),
    },
    (t) => [
        foreignKey({ name: "outages_unit_id_fkey", columns: [t.unitId], foreignColumns: [units.id] }),
        foreignKey({ name: "outages_plant_id_fkey", columns: [t.plantId], foreignColumns: [plants.id] }),
        check("outages_dates_check", sql`${t.endDate} >= ${t.startDate}`),
        check("outages_type_check", sql`${t.type} in ('Major', 'Minor')`),
        index("outages_unit_id_start_date_idx").on(t.unitId, t.startDate),
    ],
)

// Which tags an outage covers (an outage can cover several tags on its unit)
export const outageTags = dev.table(
    "outage_tags",
    {
        outageId: uuid("outage_id").notNull(),
        tagId: uuid("tag_id").notNull(),
    },
    (t) => [
        // Column order matches the live database (tag_id, outage_id); changing it makes db:push try to drop and re-add the key
        primaryKey({ name: "outage_tags_pkey", columns: [t.tagId, t.outageId] }),
        foreignKey({ name: "outage_tags_outage_id_fkey", columns: [t.outageId], foreignColumns: [outages.id] }).onDelete("cascade"),
        foreignKey({ name: "outage_tags_tag_id_fkey", columns: [t.tagId], foreignColumns: [tags.id] }),
        index("outage_tags_tag_id_idx").on(t.tagId),
    ],
)

// One row per piece of maintenance done on a tag (valve), usually during an outage
export const tagMaintenanceHistory = dev.table(
    "tag_maintenance_history",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        // Null for work done outside an outage
        outageId: uuid("outage_id"),
        tagId: uuid("tag_id").notNull(),
        performedOn: date("performed_on").notNull(),
        notes: text("notes"),
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
        foreignKey({ name: "tag_maintenance_tag_id_fkey", columns: [t.tagId], foreignColumns: [tags.id] }),
        // If an outage is given, the tag must be one that outage covers
        foreignKey({
            name: "tag_maintenance_outage_tag_fkey",
            columns: [t.outageId, t.tagId],
            foreignColumns: [outageTags.outageId, outageTags.tagId],
        }),
        index("tag_maintenance_tag_id_performed_on_idx").on(t.tagId, t.performedOn),
    ],
)

export type Contact = typeof contacts.$inferSelect
export type NewContact = typeof contacts.$inferInsert
export type Company = typeof companies.$inferSelect
export type NewCompany = typeof companies.$inferInsert
export type Account = typeof accounts.$inferSelect
export type NewAccount = typeof accounts.$inferInsert
export type Task = typeof tasks.$inferSelect
export type NewTask = typeof tasks.$inferInsert
export type Outage = typeof outages.$inferSelect
export type NewOutage = typeof outages.$inferInsert
export type TagMaintenanceHistory = typeof tagMaintenanceHistory.$inferSelect
export type NewTagMaintenanceHistory = typeof tagMaintenanceHistory.$inferInsert