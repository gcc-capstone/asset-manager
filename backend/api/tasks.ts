import { Hono } from 'hono';
import {eq } from 'drizzle-orm';
import { db } from '../db';
import { tasks } from '../db/schema';

const app = new Hono()

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Get all tasks through /tasks route
app.get('/tasks', async (c) => {
    const rows = await db.select().from(tasks);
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

    for (const key of ['outageId', 'assigneeId'] as const) {
        if (body[key] != null && !UUID_RE.test(body[key])) {
            return c.json({ error: `Invalid ${key}`, }, 400);
        }
    }
    if (!UUID_RE.test(body.outageId)) {
        return c.json({ error: 'Invalid outageId' }, 400);
    }
    if (typeof body.dueDate !== 'string' || !body.dueDate.trim()) {
        return c.json({ error: 'dueDate is required' }, 400);
    }
    if (body.isCompleted != null && body.isCompleted !== 0 && body.isCompleted !== 1) {
        return c.json({ error: 'isCompleted must be 0 or 1' }, 400);
    }

    const [created] = await db.insert(tasks)
        .values({
            title: body.title.trim(),
            outageId: body.outageId,
            assigneeId: body.assigneeId ?? null,
            isCompleted: body.isCompleted ?? 0,
            dueDate: body.dueDate.trim(),
            category: body.category,
            description: body.description,
        }).returning();

    return c.json(created, 201);
});

// Mark a task completed through /tasks/:id
app.patch('/tasks/:id', async (c) => {
    const id = c.req.param('id');
    if (!UUID_RE.test(id)) {
        return c.json({ error: 'Invalid task id' }, 400);
    }

    const [updated] = await db.update(tasks)
        .set({ isCompleted: 1 })
        .where(eq(tasks.id, id))
        .returning();

    if (!updated) return c.json({ error: 'Task not found' }, 404);
    return c.json(updated);
});

export default app;
