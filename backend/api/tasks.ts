import { Hono } from 'hono';
import {eq } from 'drizzle-orm';
import { db } from '../db'; //Come back and figure this error out
import { tasks } from '../db/schema.js'

const app = new Hono()

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Get all tasks through /tasks route
app.get('/tasks', async (c) => {
    const rows = await db.select.from(tasks);
    return c.json(rows);
})

// Get a specific task by task ID
app.get('/tasks/:id', async (c) => {
    const id = c.req.param('id');
    if (!UUID_RE.test(id)) {
        return c.json({error: 'Invalid task id'}, 400);
    }

    const [task] = await db.select().from(tasks).where(eq(tasks.id, id));
    if (!task) {
        return c.json({ error: 'Task not found' }, 404);
    }
    return c.json(task);
});

// Post a task 
app.post('/tasks', async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!body || typeof body.title !== 'string' || !body.title.trim()) {
        return c.json({error: 'Title is required'}, 400);
    }

    for (const key of ['outageID', 'assigneID'] as const) {
        if (body[key] != null && !UUID_RE.test(body[key])) {
            return c.json({ error: `Invalid ${key}`, }, 400);
        }
    }

    const [created] = await db.insert(tasks)
        .values({
            title: body.title.trim(),
            outageID: body.outageID,
            assigneeID: body.assigneeID,
            isCompleted: body.isCompleted,
            dueDate: body.dueDate,
            category: body.category,
            description: body.description,
        }).returning();

    return c.json(created, 201);
});

export default app;