import { useEffect, useState } from "react";

type Task = {
  id: string;
  title: string | null;
  dueDate: string;
  plantName: string;
};

export default function ManagerDashboardPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState("");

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

  return (
    <main>
      <h1>Tasks</h1>
      {error ? <p>{error}</p> : (
        <ul>
          {tasks.map((task) => (
            <li key={task.id}>
              <strong>{task.title}</strong> — {task.plantName} — due {task.dueDate}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
