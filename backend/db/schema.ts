/**
 * Source of truth for the tables in the `dev` Postgres schema.
 * See README.md for commands to update/reset the database.
 */

import { date, foreignKey, pgSchema, smallint, text, unique, uuid }
    from "drizzle-orm/pg-core"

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

export type Contact = typeof contacts.$inferSelect
export type NewContact = typeof contacts.$inferInsert
export type Company = typeof companies.$inferSelect
export type NewCompany = typeof companies.$inferInsert
export type Account = typeof accounts.$inferSelect
export type NewAccount = typeof accounts.$inferInsert
export type Task = typeof tasks.$inferSelect
export type NewTask = typeof tasks.$inferInsert
