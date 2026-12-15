# Task API and React Integration

## Important distinction

[`backend/api/index.ts`](../backend/api/index.ts) is backend code, not React code. It runs as a Neon Function and:

1. Receives HTTP requests.
2. Validates request data.
3. Queries PostgreSQL.
4. Returns JSON responses.

React runs in the browser and calls this API. React then uses the returned data to render the user interface.

```text
React component -> HTTP request -> Hono API -> Drizzle -> PostgreSQL
       ^                                               |
       +---------------- JSON response ----------------+
```

This is a separation-of-concerns design: React manages presentation and interaction, while the backend manages validation, persistence, and database rules.

## API routes

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/health` | Check database connectivity |
| `GET` | `/tasks` | Retrieve all tasks |
| `GET` | `/tasks?plantId=<uuid>` | Retrieve tasks for one plant |
| `POST` | `/tasks` | Create a task |
| `PATCH` | `/tasks/:id` | Mark a task as completed |

Task routes require:

```http
Authorization: Bearer <API_KEY>
```

## Imports and setup

```ts
import { Hono, type Context, type Next } from "hono";
import { and, asc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
```

- **Hono** creates HTTP routes.
- **pg** creates PostgreSQL connections.
- **Drizzle** creates type-aware database queries.
- **`eq`, `and`, and `asc`** build SQL conditions and sorting.

```ts
const pool = new Pool({
    connectionString: env.postgres.databaseUrl,
    max: 5,
});

const db = drizzle(pool);
const app = new Hono();
```

A connection pool reuses database connections. Creating a new database connection for every request would be slower and less efficient.

## Authentication middleware

```ts
async function requireApiKey(ctx: Context, next: Next) {
    const header = ctx.req.header("authorization");

    if (header?.startsWith("Bearer ")) {
        const provided = Buffer.from(header.slice("Bearer ".length));

        if (
            provided.byteLength === expectedKey.byteLength &&
            timingSafeEqual(provided, expectedKey)
        ) {
            return await next();
        }
    }

    return ctx.json({ error: "Unauthorized" }, 401);
}
```

Middleware executes before a route handler. If the API key is valid, `next()` allows the request to continue. Otherwise, the API returns HTTP `401 Unauthorized`.

```text
Request -> API-key middleware -> valid -> route handler
                              -> invalid -> 401 response
```

### Security principle

Do not put a private API key directly in browser React code. Browser JavaScript can be inspected by users. A production application should use user authentication or a server-side proxy when React needs to call protected data.

## Validation helpers

All client input is untrusted until validated.

```ts
function isUuid(value: unknown): value is string {
    return typeof value === "string" && uuidPattern.test(value);
}
```

The `unknown` type is intentional. Data received over HTTP is not automatically safe or correctly shaped.

```ts
function isDate(value: unknown): value is string {
    if (typeof value !== "string" || !datePattern.test(value)) {
        return false;
    }

    const parsed = new Date(`${value}T00:00:00Z`);

    return (
        !Number.isNaN(parsed.valueOf()) &&
        parsed.toISOString().slice(0, 10) === value
    );
}
```

This checks both the `YYYY-MM-DD` format and whether the date is real. For example, `2026-02-30` should not be accepted.

## Getting tasks

```ts
app.get("/tasks", async (ctx) => {
    const plantId = ctx.req.query("plantId");

    const rows = await db
        .select({ task: tasks, plantName: plants.name })
        .from(tasks)
        .innerJoin(plants, eq(tasks.plantId, plants.id))
        .where(plantId ? eq(tasks.plantId, plantId) : undefined)
        .orderBy(asc(tasks.dueDate));

    return ctx.json(
        rows.map(({ task, plantName }) => ({ ...task, plantName }))
    );
});
```

The optional query parameter means the same endpoint supports both:

```http
GET /tasks
GET /tasks?plantId=550e8400-e29b-41d4-a716-446655440000
```

The database query joins tasks to plants so the response can include `plantName`, and sorts tasks by due date.

Example response:

```json
[
  {
    "id": "task-id",
    "plantId": "plant-id",
    "plantName": "Main Plant",
    "outageId": null,
    "assigneeId": "assignee-id",
    "title": "Order replacement valve",
    "isCompleted": 0,
    "dueDate": "2026-12-20",
    "category": "Parts",
    "description": "Order the replacement valve"
  }
]
```

`GET` is used for retrieval and should not modify database state.

## Creating a task

```ts
app.post("/tasks", async (ctx) => {
    const body = await ctx.req.json().catch(() => null);

    // Validate title, category, and description.
    // Validate plantId, assigneeId, dueDate, and optional outageId.
    // Confirm that the plant and outage exist.

    const [row] = await db.insert(tasks).values({
        plantId: body.plantId,
        outageId: body.outageId || null,
        assigneeId: body.assigneeId,
        title: body.title.trim(),
        isCompleted: 0,
        dueDate: body.dueDate,
        category: body.category.trim(),
        description: body.description.trim(),
    }).returning();

    return ctx.json(row, 201);
});
```

Example request body:

```json
{
  "title": "Order replacement valve",
  "plantId": "plant-uuid",
  "assigneeId": "assignee-uuid",
  "dueDate": "2026-12-20",
  "category": "Parts",
  "description": "Order the replacement valve",
  "outageId": null
}
```

The API returns HTTP `201 Created` after the database insert succeeds. The task starts with `isCompleted: 0`.

### Referential validation

An ID can have the correct UUID format but still not exist. The API therefore checks that the plant exists. If an outage is supplied, it also checks that the outage belongs to the selected plant:

```text
Task -> plantId -> Plant
Task -> outageId -> Outage -> Unit -> Plant
```

This prevents a task for Plant A from being linked to an outage belonging to Plant B.

## Completing a task

```ts
app.patch("/tasks/:id", async (ctx) => {
    const id = ctx.req.param("id");
    const body = await ctx.req.json().catch(() => null);

    if (body?.completed !== true) {
        return ctx.json({ error: "completed must be true" }, 400);
    }

    const [row] = await db.update(tasks)
        .set({ isCompleted: 1 })
        .where(eq(tasks.id, id))
        .returning();

    if (!row) {
        return ctx.json({ error: "task not found" }, 404);
    }

    return ctx.json(row);
});
```

Example request:

```http
PATCH /tasks/task-uuid
Content-Type: application/json
```

```json
{
  "completed": true
}
```

`PATCH` is appropriate because only part of the task is being changed. The database stores completion as an integer:

```text
0 = open
1 = completed
```

React can convert this to a boolean with `task.isCompleted === 1`.

## Database schema

The task table is defined in [`backend/db/schema.ts`](../backend/db/schema.ts):

```ts
export const tasks = dev.table("tasks", {
    id: uuid("id").primaryKey().defaultRandom(),
    plantId: uuid("plant_id").notNull(),
    outageId: uuid("outage_id"),
    assigneeId: uuid("assignee_id"),
    title: text("title"),
    isCompleted: smallint("is_completed").notNull(),
    dueDate: date("due_date").notNull(),
    category: text("category"),
    description: text("description"),
});
```

- `id` uniquely identifies a task.
- `plantId` is required.
- `outageId` is optional.
- `isCompleted` stores the completion state.
- `dueDate` is stored as a database date.
- Foreign keys connect tasks to plants and outages.

The migration in [`backend/drizzle/0002_tasks_plant_and_optional_outage.sql`](../backend/drizzle/0002_tasks_plant_and_optional_outage.sql) updates the database to match this model.

## React integration

### Loading tasks with `useEffect`

```tsx
import { useEffect, useState } from "react";

type Task = {
    id: string;
    plantId: string;
    plantName: string;
    title: string;
    dueDate: string;
    isCompleted: number;
};

function TaskList({ plantId }: { plantId?: string }) {
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        async function loadTasks() {
            try {
                setLoading(true);

                const query = plantId
                    ? `?plantId=${encodeURIComponent(plantId)}`
                    : "";

                const response = await fetch(`/api/tasks${query}`);

                if (!response.ok) {
                    throw new Error("Could not load tasks");
                }

                setTasks(await response.json());
            } catch {
                setError("Unable to load tasks");
            } finally {
                setLoading(false);
            }
        }

        loadTasks();
    }, [plantId]);

    if (loading) return <p>Loading tasks...</p>;
    if (error) return <p>{error}</p>;

    return (
        <ul>
            {tasks.map((task) => (
                <li key={task.id}>
                    {task.title} — {task.dueDate}
                </li>
            ))}
        </ul>
    );
}
```

React principles demonstrated:

- `useState` stores changing data.
- `useEffect` performs the HTTP side effect after rendering.
- The effect dependency array causes a reload when `plantId` changes.
- `map` converts data into UI.
- `key={task.id}` lets React track list items efficiently.
- Loading and error states make asynchronous behavior visible to the user.

### Creating a task from React

```tsx
async function createTask(formData: object) {
    const response = await fetch("/api/tasks", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error ?? "Unable to create task");
    }

    return response.json();
}
```

A controlled React input might look like this:

```tsx
const [title, setTitle] = useState("");

<input
    value={title}
    onChange={(event) => setTitle(event.target.value)}
/>
```

React owns the input value. This is called a **controlled component**. The form can validate, submit, reset, or disable the input based on React state.

### Completing a task from React

```tsx
async function completeTask(taskId: string) {
    const response = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ completed: true }),
    });

    if (!response.ok) {
        throw new Error("Unable to complete task");
    }

    return response.json();
}
```

After the server confirms the change, update React state immutably:

```tsx
await completeTask(task.id);

setTasks((currentTasks) =>
    currentTasks.map((currentTask) =>
        currentTask.id === task.id
            ? { ...currentTask, isCompleted: 1 }
            : currentTask
    )
);
```

Creating a new array instead of mutating the old one follows React's immutable state principle:

```ts
// Good
setTasks(tasks.map(...));

// Avoid
tasks[0].isCompleted = 1;
```

## Server-confirmed versus optimistic updates

The simple approach is server-confirmed:

```text
User clicks Complete
        |
        v
PATCH request
        |
        v
Database updates
        |
        v
React updates its state
```

An optimistic update changes the UI immediately and rolls it back if the request fails. Optimistic updates can feel faster but require more error-handling logic. Server-confirmed updates are usually the better starting point for this feature because the database remains the source of truth.
