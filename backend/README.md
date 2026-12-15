# Backend

The asset manager backend is serverless. Data is stored with Neon/PostgresSQL, and the API runs as a Neon Function (a Node.js HTTP handler deployed next to the database).

## Folder layout

```text
backend/
  api/index.ts          The `api` Neon Function (routes, auth check)
  cron/index.ts         The `cron` Neon Function (hourly "Hello Cron" demo)
  cron/outage-tasks.ts  The `outagetasks` Neon Function (nightly outage task job)
  cron/test/            Dummy data and a helper for testing the outage task job
  db/schema.ts          Source of truth for the production tables (`dev` schema)
  db/task-outage.ts     Source of truth for the Task/Outage branch tables (`main` schema)
  drizzle/              SQL generated from db/schema.ts (for review / history)
  drizzle-task-outage/  SQL generated from db/task-outage.ts
  neon.ts               Neon config: which functions exist and their environment variables
  drizzle.config.ts     drizzle-kit config for production (reads the database URL from .env.local)
  drizzle.task-outage.config.ts  drizzle-kit config for the Task/Outage branch
  .env.example          Template for .env.local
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

## Outage Task Job

The `outagetasks` function runs every night at midnight US Eastern time. It works on the `main.outage` and `main.task` tables, which currently exist only on the `Task/Outage` branch.

For each outage where `is_task_created` is false and `start_date` is after today but no more than a year away, it creates a "Prepare for outage" task due 7 days before the outage, and sets `is_task_created` to true. Both changes happen in one transaction, so running the job more than once never creates a second task for the same outage.

Cron schedules run in UTC, so the trigger fires at 04:00 and 05:00 UTC and the job only acts on the run that is midnight in New York. On branches without the tables (such as production) it logs "tables not found" and does nothing.

* **Deploy to the Task/Outage branch** (keeps `.env.local` pointing at production):
    ```bash
    npx neon@latest deploy --branch Task/Outage --no-env-pull --env .env.local
    ```

* **View its logs:**
    ```bash
    npx neon@latest logs query --source function --branch Task/Outage --since 1h
    ```

### Testing the outage task job

These commands work against the `Task/Outage` branch (set `OUTAGE_TEST_BRANCH` to use another). Dummy rows have descriptions starting with `DUMMY`; real rows are never touched.

* **SEED** (delete old dummy rows and insert 7 fresh ones covering each rule):
    ```bash
    npm run test:outages -- seed
    ```

* **RUN** (run the deployed job now, ignoring the midnight check):
    ```bash
    npm run test:outages -- run
    npm run test:outages -- run 2027-01-15   # pretend today is another date
    ```
    This calls `POST /run` on the function with `Authorization: Bearer <API_KEY>` from `.env.local`.

* **CHECK** (show each dummy outage and how many tasks point to it):
    ```bash
    npm run test:outages -- check
    ```
    Right after `seed`, only #7 has a task (it simulates an outage an earlier run already handled). After a run, #1–#3 and #7 should each have exactly 1 task, and the rest 0. Running the job again must not change this. `is_task_created` should be `true` exactly when `tasks` is 1.

* **RESET** (delete all dummy rows and their tasks):
    ```bash
    npm run test:outages -- reset
    ```

The SQL behind these commands is in `cron/test/` (`seed.sql`, `check.sql`, `reset.sql`). You can also paste it into the Neon SQL editor after switching it to the `Task/Outage` branch.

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

### Task/Outage branch tables

The `main.outage` and `main.task` tables on the `Task/Outage` branch are defined separately in `db/task-outage.ts`, so the production commands above never touch them. These commands find the branch's connection string through the Neon CLI and ignore `.env.local`.

* **SYNC** (update the Task/Outage branch to match `db/task-outage.ts`):
    ```bash
    npm run db:push:task-outage
    ```

* **GENERATE** (write reviewable SQL to `drizzle-task-outage/`):
    ```bash
    npm run db:generate:task-outage
    ```

Change these tables by editing `db/task-outage.ts` and syncing, not in the Neon console.