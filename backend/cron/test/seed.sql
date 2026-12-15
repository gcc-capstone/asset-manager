-- Dummy outages for testing the outagetasks job on the Task/Outage branch.
-- Safe to re-run: it first deletes any earlier DUMMY rows (and their tasks), then inserts a fresh set.
-- Dates are relative to today's date in America/New_York, matching the job.
--
-- Before any run: only #7 has a task (is_task_created = true, tasks = 1); every other outage has false / 0.
-- Expected after one run of the job (for today's date): 3 new tasks, for #1, #2 and #3; #7 still has exactly 1.
-- Running the job again must create 0 more.

DELETE FROM main.task WHERE outage_id IN (SELECT outage_id FROM main.outage WHERE description LIKE 'DUMMY%');
DELETE FROM main.outage WHERE description LIKE 'DUMMY%';

WITH today AS (SELECT (now() AT TIME ZONE 'America/New_York')::date AS d)
INSERT INTO main.outage (unit_id, tag_id, plant_id, start_date, end_date, type, description, is_task_created)
SELECT gen_random_uuid(), gen_random_uuid(), v.plant_id::uuid, v.start_date, v.start_date + 3, v.type, v.description, v.is_task_created
FROM today, LATERAL (VALUES
    ('11111111-1111-1111-1111-111111111111', d + 30,                                'Refueling',   'DUMMY #1: starts in 30 days -> task', false),
    ('11111111-1111-1111-1111-111111111111', d + 1,                                 'Maintenance', 'DUMMY #2: starts tomorrow -> task (due date already past)', false),
    ('11111111-1111-1111-1111-111111111111', (d + interval '1 year')::date,         'Refueling',   'DUMMY #3: starts exactly 1 year out -> task', false),
    ('11111111-1111-1111-1111-111111111111', (d + interval '1 year')::date + 1,     'Refueling',   'DUMMY #4: 1 year + 1 day out -> no task (too far)', false),
    ('11111111-1111-1111-1111-111111111111', d,                                     'Maintenance', 'DUMMY #5: starts today -> no task (not in the future)', false),
    ('11111111-1111-1111-1111-111111111111', d - 10,                                'Maintenance', 'DUMMY #6: started 10 days ago -> no task', false),
    ('11111111-1111-1111-1111-111111111111', d + 20,                                'Maintenance', 'DUMMY #7: already has its task -> no second task', true)
) AS v(plant_id, start_date, type, description, is_task_created);

-- #7 simulates an outage an earlier run already handled, so it gets its task now (flag and task always go together)
INSERT INTO main.task (plant_id, outage_id, title, due_date)
SELECT plant_id, outage_id, 'Prepare for outage', start_date - 7
FROM main.outage
WHERE description LIKE 'DUMMY #7:%';
