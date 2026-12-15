import { useEffect, useState } from "react";
import TaskCalendar from "../components/TaskCalendar";
import TaskDetails from "../components/TaskDetails";
import type { Task } from "../types/Task";
import "./ManagerDashboardPage.css";

type TaskFilter = "all" | "active" | "completed" | "overdue";

export default function ManagerDashboardPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [taskFilter, setTaskFilter] = useState<TaskFilter>("all");

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/tasks`, {
      headers: { Authorization: `Bearer ${import.meta.env.VITE_API_KEY}` },
    })
      .then((response) => {
        if (!response.ok) throw new Error("Failed to load tasks");
        return response.json();
      })
      .then(setTasks)
      //checks if the fetch from the db succeded. If you need to do debugging 
      //    use .catch((requestError: Error) => setError(requestError.message)); instead becasue 
      //    it gives a more helpful error message.
      .catch(() => setError("Failed to load task data"));
  }, []);

  const selectedTask = tasks.find((task) => task.id === selectedTaskId);
  const completeTask = (taskId: string) => {
    setTasks((currentTasks) => currentTasks.map((task) => (
      task.id === taskId ? { ...task, isCompleted: 1 } : task
    )));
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
            <h2>Task list</h2>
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
                      <strong>{task.title}</strong> — {task.plantName} — due {task.dueDate}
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
    </main>
  );
}
