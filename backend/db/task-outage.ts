/**
 * Tables in the `main` Postgres schema of the Task/Outage Neon branch (outages and their tasks).
 * Used by the outagetasks job. Kept separate from db/schema.ts (production's `dev` schema) until the
 * team settles on one design, so production's `npm run db:push` never touches these tables.
 *
 * Sync the Task/Outage branch to this file with:
 *   npm run db:push:task-outage
 * or write reviewable SQL into ./drizzle-task-outage with:
 *   npm run db:generate:task-outage
 */
import { sql } from "drizzle-orm"
import { boolean, check, date, foreignKey, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core"

export const main = pgSchema("main")

export const category = main.enum("category", ["Major", "Minor"])

export const outages = main.table(
    "outage",
    {
        outageId: uuid("outage_id").primaryKey().defaultRandom(),
        unitId: uuid("unit_id").notNull(),
        tagId: uuid("tag_id").notNull(),
        startDate: date("start_date").notNull(),
        endDate: date("end_date").notNull(),
        type: text("type").notNull(),
        description: text("description"),
        flag: text("flag"),
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
        // Set to true by the outagetasks job once it has created the outage's "Prepare for outage" task
        isTaskCreated: boolean("is_task_created").notNull().default(false),
        // Every outage belongs to a plant. No plants table exists yet, so the default is a random placeholder ID.
        plantId: uuid("plant_id").notNull().defaultRandom(),
    },
    (t) => [check("outage_check", sql`${t.endDate} >= ${t.startDate}`)],
)

export const tasks = main.table(
    "task",
    {
        taskId: uuid("task_id").primaryKey().defaultRandom(),
        plantId: uuid("plant_id").notNull(),
        outageId: uuid("outage_id"),
        // No foreign key yet: there is no accounts table in this schema
        assigneeAccountId: uuid("assignee_account_id"),
        title: text("title").notNull(),
        completed: boolean("completed").notNull().default(false),
        dueDate: date("due_date"),
        category: category("category"),
        description: text("description"),
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
        foreignKey({
            name: "task_outage_id_fkey",
            columns: [t.outageId],
            foreignColumns: [outages.outageId],
        }).onDelete("set null"),
    ],
)

export type Outage = typeof outages.$inferSelect
export type NewOutage = typeof outages.$inferInsert
export type Task = typeof tasks.$inferSelect
export type NewTask = typeof tasks.$inferInsert
