# Backend

The asset manager backend is serverless. Data is stored with Neon/PostgresSQL, and the API runs as a Neon Function (a Node.js HTTP handler deployed next to the database).

## Folder layout

```text
backend/
  api/index.ts        The `api` Neon Function (routes, auth check)
  db/schema.ts        Source of truth for the database tables
  drizzle/            SQL generated from db/schema.ts (for review / history)
  neon.ts             Neon config: which functions exist and their environment variables
  drizzle.config.ts   drizzle-kit config (reads the database URL from .env.local)
  .env.example        Template for .env.local
```

## Setup

* **Install dependencies:**
    ```bash
    npm install
    ```
* **Sign in to Neon CLI:**
    ```bash
    npx neon@latest login
    ```
* **Link folder to Neon DB:**
    ```bash
    npx neon@latest link --project-id empty-union-35543967 --branch production
    ```
* **Write API_KEY into .env.local**

## Run Neon Functions locally

```bash
npx neon@latest dev --env .env.local
```

Serves the function at `http://localhost:8787` with hot reload. It uses the database in `.env.local`, so local writes go to that branch (currently production).

## Deploy Neon Functions

```bash
npx neon@latest deploy --env .env.local
```

Applies `neon.ts` to the linked branch: builds and deploys the function and uploads `API_KEY` from `.env.local`. It prints the function URL when done.

To change the API key, put a new value in `.env.local`, redeploy, and share the new value with anyone who calls the API.

## View Neon Function Logs

```bash
npx neon@latest logs query --source function --since 1h
```

## Database Commands

* **SYNC** (update the live database to match `db/schema.ts`):
    ```bash
    npm run db:push
    ```
    Compares the database with the schema and runs only the changes needed. Existing rows are kept. It asks before applying anything, and warns separately if a change would delete data. When nothing differs it prints `No changes detected`.

* **RESET** (recreate tables from scratch):

    **Warning**: *This deletes all data without confirmation.*
    ```bash
    node --env-file=.env.local -e "const pg=require('pg');const c=new pg.Client({connectionString:process.env.DATABASE_URL_UNPOOLED});c.connect().then(()=>c.query('DROP SCHEMA IF EXISTS dev CASCADE')).then(()=>c.end())" && npm run db:push -- --force
    ```
    Drops the whole `dev` schema, then recreates it from `db/schema.ts`. If it is run by mistake, Neon can restore the branch to an earlier point in time from the console.

* **GENERATE** (write reviewable SQL migrations to `drizzle/`):
    ```bash
    npm run db:generate
    ```