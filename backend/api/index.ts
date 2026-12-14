/**
 * Dummy REST API for the application, deployed as the `api` Neon Function.
 *
 *   GET  /health     public: checks that the function can reach Postgres
 *   GET  /contacts   list contacts            (needs Authorization: Bearer <API_KEY>)
 *   POST /contacts   create a contact         (needs Authorization: Bearer <API_KEY>)
 *                    body: { "name": string, "phone": string, "email"?: string }
 */
import { timingSafeEqual } from "node:crypto";
import { Hono, type MiddlewareHandler, type Context, type Next } from "hono";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { parseEnv } from "@neon/env";
import { attachDatabasePool } from "@neon/functions";
import config from "../neon";
import { contacts } from "../db/schema";
import { outageRoutes } from "./outages";

const env = parseEnv(config, "api");

// One pool per isolate, reused across requests
const pool = new Pool({ connectionString: env.postgres.databaseUrl, max: 5 });
attachDatabasePool(pool);

const db = drizzle(pool);
const app = new Hono();

// The function URL is public, so every data route checks a shared API key
const expectedKey = Buffer.from(env.function.API_KEY);

/**
 * Constraint which enforces that the correct API key is used to access the Database.
 */
async function requireApiKey(ctx: Context, next: Next) {
    const header = ctx.req.header("authorization");

    if (header?.startsWith("Bearer ")) {
        const provided = Buffer.from(header.slice("Bearer ".length));
        if (
            provided.byteLength === expectedKey.byteLength &&
            timingSafeEqual(provided, expectedKey)
        ) {
            return next();
        }
    }
    return ctx.json({ error: "Unauthorized" }, 401);
};

///=====================================================================================================================
/// Health check endpoint for the database. No API key required.

app.get("/health", async (ctx) => {
    await db.execute(sql`select 1`);
    return ctx.json({ ok: true, database: "reachable" });
});

///=====================================================================================================================
/// Contacts endpoint

app.use("/contacts", requireApiKey);
app.use("/contacts/*", requireApiKey);

app.get("/contacts", async (ctx) => {
    return ctx.json(await db.select().from(contacts).orderBy(contacts.name));
});

app.post("/contacts", async (ctx) => {
    const body = await ctx.req.json().catch(() => null);
    if (
        typeof body?.name !== "string" || !body.name.trim() ||
        typeof body?.phone !== "string" || !body.phone.trim()
    ) {
        return ctx.json({ error: "name and phone are required strings" }, 400);
    }
    if (body.email !== undefined && typeof body.email !== "string") {
        return ctx.json({ error: "email must be a string" }, 400);
    }
    const [row] = await db
        .insert(contacts)
        .values({
            name: body.name.trim(),
            phone: body.phone.trim(),
            email: body.email?.trim() || null,
        })
        .returning();
    return ctx.json(row, 201);
});

// Outage endpoints
app.use("/outages", requireApiKey);
app.use("/outages/*", requireApiKey);
app.use("/units", requireApiKey);
app.use("/units/*", requireApiKey);
app.route("/", outageRoutes(db));

app.notFound((ctx) => ctx.json({ error: "Not found" }, 404));
app.onError((err, ctx) => {
    console.error(err);
    return ctx.json({ error: "Internal server error" }, 500);
});

export default app;
