-- Removes all DUMMY outages and the tasks the job created for them. Real rows are not touched.

DELETE FROM main.task WHERE outage_id IN (SELECT outage_id FROM main.outage WHERE description LIKE 'DUMMY%');
DELETE FROM main.outage WHERE description LIKE 'DUMMY%';
