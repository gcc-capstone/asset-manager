import { useEffect, useState } from "react";
import TaskCalendar from "../components/tasks/TaskCalendar";
import TaskCreationForm from "../components/tasks/TaskCreationForm";
import TaskDetails from "../components/tasks/TaskDetails";
import type { Task } from "../types/Task";
import "./ManagerDashboardPage.css";

type TaskFilter = "all" | "active" | "completed" | "overdue";

const loadTasks = () => fetch(`${import.meta.env.VITE_API_URL}/tasks`, {
  headers: { Authorization: `Bearer ${import.meta.env.VITE_API_KEY}` },
})
  .then((response) => {
    if (!response.ok) throw new Error();
    return response.json() as Promise<Task[]>;
  });

export default function ManagerDashboardPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [taskFilter, setTaskFilter] = useState<TaskFilter>("all");
  const [showTaskForm, setShowTaskForm] = useState(false);

  useEffect(() => {
    loadTasks()
      .then(setTasks)
      .catch(() => setError("Failed to load task data"));
  }, []);

  const selectedTask = tasks.find((task) => task.id === selectedTaskId);
  const completeTask = async (taskId: string) => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/tasks/${taskId}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${import.meta.env.VITE_API_KEY}` },
      });
      if (!response.ok) throw new Error();
      window.location.reload();
    } catch {
      setError("Failed to complete task");
    }
  };
  const today = new Date().toISOString().slice(0, 10);
  const visibleTasks = tasks
    .filter((task) => {
      const completed = task.isCompleted === 1;
      const overdue = !completed && task.dueDate < today;

      if (taskFilter === "completed") return completed;
      if (taskFilter === "overdue") return overdue;
      if (taskFilter === "active") return !completed;
      return true;
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return (
    <main className="manager-dashboard">
      <h1>Tasks</h1>
      {selectedTask ? <TaskDetails task={selectedTask} onBack={() => setSelectedTaskId(null)} /> : (
        <div className="manager-dashboard-content">
          <section className="task-list">
            <div className="task-list-header">
              <h2>Task list</h2>
              <button type="button" onClick={() => setShowTaskForm(true)}>Add task</button>
            </div>
            <label>
              Show:
              <select value={taskFilter} onChange={(event) => setTaskFilter(event.target.value as TaskFilter)}>
                <option value="all">All tasks</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="overdue">Overdue</option>
              </select>
            </label>
            {error ? <p>{error}</p> : (
              <ul>
                {visibleTasks.map((task) => (
                  <li key={task.id}>
                    <button className="task-link" type="button" onClick={() => setSelectedTaskId(task.id)}>
                      <strong>{task.title}</strong> — {task.plantName ?? "—"} — due {task.dueDate}
                    </button>
                    {!task.isCompleted && (
                      <button type="button" onClick={() => completeTask(task.id)}>
                        Complete
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="task-calendar">
            <h2>Calendar</h2>
            <TaskCalendar tasks={tasks} onTaskClick={setSelectedTaskId} />
          </section>
        </div>
      )}
      {showTaskForm && (
        <TaskCreationForm
          onClose={() => setShowTaskForm(false)}
          onCreate={async (task) => {
            try {
              const response = await fetch(`${import.meta.env.VITE_API_URL}/tasks`, {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${import.meta.env.VITE_API_KEY}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify(task),
              });
              if (!response.ok) throw new Error();
              setTasks(await loadTasks());
              setShowTaskForm(false);
            } catch {
              setError("Failed to create task");
            }
          }}
        />
      )}
    </main>
  );
}
