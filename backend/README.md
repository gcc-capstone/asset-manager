# Backend

The asset manager backend is serverless. Data is stored with Neon/PostgresSQL, and the API runs as a Neon Function (a Node.js HTTP handler deployed next to the database).

## Folder layout

```text
backend/
  api/index.ts          The `api` Neon Function (routes, auth check)
  cron/outage-tasks.ts  The `outagetasks` Neon Function (nightly outage task job)
  cron/test/            Dummy data and a helper for testing the outage task job
  db/schema.ts          Source of truth for the database tables (`dev` schema)
  drizzle/              SQL generated from db/schema.ts (for review / history)
  neon.ts               Neon config: which functions exist and their environment variables
  drizzle.config.ts     drizzle-kit config (reads the database URL from .env.local)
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

The `outagetasks` function runs every night at midnight US Eastern time. It works on `dev.outages` and `dev.tasks` (defined in `db/schema.ts`).

For each outage where `is_task_created` is false and `start_date` is after today but no more than a year away, it creates a "Prepare for outage" task due 7 days before the outage, and sets `is_task_created` to true. Both changes happen in one transaction, so running the job more than once never creates a second task for the same outage.

Cron schedules run in UTC, so the trigger fires at 04:00 and 05:00 UTC and the job only acts on the run that is midnight in New York. On branches whose tables are missing `dev.outages.is_task_created` it logs "tables not found" and does nothing.

**It runs on production.** The `outage-tasks-midnight` trigger is declared with `enabled: true` in `neon.ts`, so it is created and switched on by the normal production deploy (`npx neon@latest deploy --env .env.local`), and by deploys to any other branch.

New outages get `is_task_created = false` and their unit's `plant_id` when they are created through `POST /outages` (`api/outages.ts`), so the frontend's Add outage form doesn't send either field.

* **View its logs:**
    ```bash
    npx neon@latest logs query --source function --since 1h
    ```

* **Pause it** (until the next deploy, which switches it back on):
    ```bash
    npx neon@latest triggers list
    npx neon@latest triggers disable <trigger-id> --branch production
    ```
    To stop it for good, set `enabled: false` in `neon.ts` and deploy.

### Testing the outage task job

Test on a separate Neon branch, never on production: `run` runs the real job, and `seed` adds dummy rows. The commands use a branch called `outage-test` (set `OUTAGE_TEST_BRANCH` to use another) and refuse to run against `production`.

* **Create the test branch** (a copy of production's data) and deploy the functions to it:
    ```bash
    npx neon@latest branches create --name outage-test --parent production
    npx neon@latest deploy --branch outage-test --no-env-pull --env .env.local
    ```
    `--no-env-pull` keeps `.env.local` pointing at production. When you're done: `npx neon@latest branches delete outage-test`.

Dummy outages have descriptions starting with `DUMMY` and belong to a `DUMMY unit` (with its own dummy plant, company and contact); `seed`, `check` and `reset` never touch real rows. Because the branch is a copy of production, `run` also creates tasks for the copied real outages that are due (only on the branch).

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

* **RESET** (delete all dummy rows, their tasks, and the dummy unit/plant/company/contact):
    ```bash
    npm run test:outages -- reset
    ```

The SQL behind these commands is in `cron/test/` (`seed.sql`, `check.sql`, `reset.sql`). You can also paste it into the Neon SQL editor after switching it to the `outage-test` branch.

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

To run SYNC against another branch instead of production, pass its connection string:
```bash
DATABASE_URL_UNPOOLED="$(npx neon@latest connection-string <branch>)" npm run db:push
```