-- Shows each DUMMY outage, whether the job has marked it, and how many tasks point at it.
-- tasks must never be more than 1: that would mean the job created a duplicate.
-- is_task_created should be true exactly when tasks is 1.

SELECT o.description,
       o.start_date::text AS start_date,
       o.is_task_created,
       count(t.id)::int AS tasks,
       min(t.title)      AS task_title,
       min(t.due_date)::text AS task_due_date
FROM dev.outages o
LEFT JOIN dev.tasks t ON t.outage_id = o.id
WHERE o.description LIKE 'DUMMY%'
GROUP BY o.id, o.description, o.start_date, o.is_task_created
ORDER BY o.description;
