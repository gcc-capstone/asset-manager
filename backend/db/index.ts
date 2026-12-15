import { attachDatabasePool } from "@neon/functions";
import { parseEnv } from "@neon/env";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import config from "../neon";

const env = parseEnv(config, "api");

export const pool = new Pool({
    connectionString: env.postgres.databaseUrl,
    max: 5,
});

attachDatabasePool(pool);

export const db = drizzle(pool);