-- Every outage, whether the outage task job has handled it, and its "Prepare for outage on <date>" task.
-- is_task_created should be true exactly when prep_tasks is 1; prep_tasks should never be more than 1.
-- Read-only: run by `npm run test:outages -- check`, or paste into the Neon SQL editor.

SELECT p.name                     AS plant,
       u.name                     AS unit,
       o.start_date::text         AS start_date,
       left(o.description, 40)    AS description,
       o.is_task_created,
       count(t.id)::int           AS prep_tasks,
       min(t.due_date)::text      AS task_due_date
FROM dev.outages o
JOIN dev.units u  ON u.id = o.unit_id
JOIN dev.plants p ON p.id = o.plant_id
LEFT JOIN dev.tasks t ON t.outage_id = o.id AND t.title LIKE 'Prepare for outage%'
GROUP BY o.id, p.name, u.name, o.start_date, o.description, o.is_task_created
ORDER BY o.start_date, o.id;
