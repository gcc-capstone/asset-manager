-- Shows each DUMMY outage, whether the job has marked it, and how many tasks point at it.
-- tasks must never be more than 1: that would mean the job created a duplicate.

SELECT o.description,
       o.start_date::text AS start_date,
       o.is_task_created,
       count(t.task_id)::int AS tasks,
       min(t.title)      AS task_title,
       min(t.due_date)::text AS task_due_date
FROM main.outage o
LEFT JOIN main.task t ON t.outage_id = o.outage_id
WHERE o.description LIKE 'DUMMY%'
GROUP BY o.outage_id, o.description, o.start_date, o.is_task_created
ORDER BY o.description;
