-- Removes all DUMMY outages, the tasks pointing at them, and the DUMMY contact/company/plant/unit. Real rows are not touched.

DELETE FROM dev.tasks WHERE outage_id IN (SELECT id FROM dev.outages WHERE description LIKE 'DUMMY%');
DELETE FROM dev.outages WHERE description LIKE 'DUMMY%';
DELETE FROM dev.units WHERE name = 'DUMMY unit';
DELETE FROM dev.plants WHERE name = 'DUMMY plant';
DELETE FROM dev.companies WHERE name = 'DUMMY company';
DELETE FROM dev.contacts WHERE name = 'DUMMY contact';
