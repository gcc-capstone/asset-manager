# Backend

The asset manager backend is serverless. Data is stored with Neon/PostgresSQL, and the API runs as a Neon Function (a Node.js HTTP handler deployed next to the database).

## Folder layout

```text
backend/
  api/index.ts          The `api` Neon Function (routes, auth check)
  cron/outage-tasks.ts  The `outagetasks` Neon Function (nightly outage task job)
  cron/test/            Commands to run the outage task job by hand and check its results on production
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

For each outage where `is_task_created` is false and `start_date` is after today but no more than a year away, it creates a "Prepare for outage on <start date>" task (for example "Prepare for outage on 2027-03-15") due 7 days before the outage, and sets `is_task_created` to true. Both changes happen in one transaction, so running the job more than once never creates a second task for the same outage.

Cron schedules run in UTC, so the trigger fires at 04:00 and 05:00 UTC and the job only acts on the run that is midnight in New York. On branches whose tables are missing `dev.outages.is_task_created` it logs "tables not found" and does nothing.

**It runs on production.** The `outage-tasks-midnight` trigger is declared with `enabled: true` in `neon.ts`, so it is created and switched on by the normal production deploy (`npx neon@latest deploy --env .env.local`), and by deploys to any other branch.

New outages get `is_task_created = false` and their unit's `plant_id` when they are created through `POST /outages` (`api/outages.ts`), so the frontend's Add outage form doesn't send either field.

**Each new outage also starts the job right away.** After `POST /outages` saves an outage, the API calls the job's `POST /run` (`api/outage-task-job.ts`), so a new outage that starts within a year gets its task within seconds instead of at midnight. The call runs in the background after the response is sent, so it never slows down or fails outage creation. If it fails, the API logs `outage task job: ...` and the nightly run creates the task instead.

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

### Running and checking the outage task job

Both commands use production (the settings in `.env.local`).

* **RUN** (run the job now instead of waiting for midnight):
    ```bash
    npm run test:outages -- run
    npm run test:outages -- run 2027-01-15   # pretend today is another date
    ```
    Calls `POST /run` on the `outagetasks` function with `Authorization: Bearer <API_KEY>`, skipping the midnight check. **This makes real changes**: it creates the tasks that are due, exactly like the nightly run. Running it again never creates a second task for the same outage (the response then lists `"created": []`).

* **CHECK** (list every outage, whether the job has handled it, and its "Prepare for outage" task):
    ```bash
    npm run test:outages -- check
    ```
    Read-only: the query runs in a read-only transaction. An outage should have `is_task_created = true` and exactly 1 prep task once the job has run on a day when it starts after today and within a year. The query is in `cron/test/check.sql`, which you can also paste into the Neon SQL editor.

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