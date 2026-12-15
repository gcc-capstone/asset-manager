-- Dummy outages for testing the outagetasks job against dev.outages / dev.tasks.
-- Run it on a test branch (outage-test by default), not production.
-- Safe to re-run: it first deletes any earlier DUMMY rows (and their tasks), then inserts a fresh set.
-- Dates are relative to today's date in America/New_York, matching the job.
--
-- dev.outages needs a real unit, so this also creates a DUMMY contact -> company -> plant -> unit chain.
--
-- Before any run: only #7 has a task (is_task_created = true, tasks = 1); every other outage has false / 0.
-- Expected after one run of the job (for today's date): 3 new tasks, for #1, #2 and #3; #7 still has exactly 1.
-- Running the job again must create 0 more.

-- Remove the previous set (same as reset.sql)
DELETE FROM dev.tasks WHERE outage_id IN (SELECT id FROM dev.outages WHERE description LIKE 'DUMMY%');
DELETE FROM dev.outages WHERE description LIKE 'DUMMY%';
DELETE FROM dev.units WHERE name = 'DUMMY unit';
DELETE FROM dev.plants WHERE name = 'DUMMY plant';
DELETE FROM dev.companies WHERE name = 'DUMMY company';
DELETE FROM dev.contacts WHERE name = 'DUMMY contact';

-- The unit the dummy outages belong to
WITH contact AS (
    INSERT INTO dev.contacts (name, phone) VALUES ('DUMMY contact', '555-0100') RETURNING id
), company AS (
    INSERT INTO dev.companies (name, primary_contact_id) SELECT 'DUMMY company', id FROM contact RETURNING id
), plant AS (
    INSERT INTO dev.plants (company_id, name) SELECT id, 'DUMMY plant' FROM company RETURNING id
)
INSERT INTO dev.units (plant_id, name) SELECT id, 'DUMMY unit' FROM plant;

-- The dummy outages, one per rule the job checks
WITH today AS (SELECT (now() AT TIME ZONE 'America/New_York')::date AS d),
     unit AS (SELECT id, plant_id FROM dev.units WHERE name = 'DUMMY unit')
INSERT INTO dev.outages (unit_id, plant_id, start_date, end_date, type, description, is_task_created)
SELECT unit.id, unit.plant_id, v.start_date, v.start_date + 3, v.type, v.description, v.is_task_created
FROM today, unit, LATERAL (VALUES
    (d + 30,                                'Major', 'DUMMY #1: starts in 30 days -> task', false),
    (d + 1,                                 'Minor', 'DUMMY #2: starts tomorrow -> task (due date already past)', false),
    ((d + interval '1 year')::date,         'Major', 'DUMMY #3: starts exactly 1 year out -> task', false),
    ((d + interval '1 year')::date + 1,     'Major', 'DUMMY #4: 1 year + 1 day out -> no task (too far)', false),
    (d,                                     'Minor', 'DUMMY #5: starts today -> no task (not in the future)', false),
    (d - 10,                                'Minor', 'DUMMY #6: started 10 days ago -> no task', false),
    (d + 20,                                'Minor', 'DUMMY #7: already has its task -> no second task', true)
) AS v(start_date, type, description, is_task_created);

-- #7 simulates an outage an earlier run already handled, so it gets its task now (flag and task always go together)
INSERT INTO dev.tasks (outage_id, title, is_completed, due_date)
SELECT id, 'Prepare for outage', 0, start_date - 7
FROM dev.outages
WHERE description LIKE 'DUMMY #7:%';
