import { useEffect, useState } from "react";
import TaskCalendar from "../components/TaskCalendar";
import TaskDetails from "../components/TaskDetails";
import type { Task } from "../types/Task";
import "./ManagerDashboardPage.css";

export default function ManagerDashboardPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/tasks`, {
      headers: { Authorization: `Bearer ${import.meta.env.VITE_API_KEY}` },
    })
      .then((response) => {
        if (!response.ok) throw new Error("Failed to load tasks");
        return response.json();
      })
      .then(setTasks)
      .catch((requestError: Error) => setError(requestError.message));
  }, []);

  const selectedTask = tasks.find((task) => task.id === selectedTaskId);

  return (
    <main className="manager-dashboard">
      <h1>Tasks</h1>
      {selectedTask ? <TaskDetails task={selectedTask} onBack={() => setSelectedTaskId(null)} /> : (
        <div className="manager-dashboard-content">
          <section className="task-list">
            <h2>Task list</h2>
            {error ? <p>{error}</p> : (
              <ul>
                {tasks.map((task) => (
                  <li key={task.id}>
                    <button type="button" onClick={() => setSelectedTaskId(task.id)}>
                      <strong>{task.title}</strong> — {task.plantName} — due {task.dueDate}
                    </button>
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
    </main>
  );
}
