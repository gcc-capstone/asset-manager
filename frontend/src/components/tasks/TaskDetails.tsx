import type { Task } from "../../types/Task";

type TaskDetailsProps = {
  task: Task;
  onBack: () => void;
};

export default function TaskDetails({ task, onBack }: TaskDetailsProps) {
  return (
    <section className="task-details">
      <button type="button" onClick={onBack}>Back to calendar</button>
      <h2>{task.title ?? "Untitled task"}</h2>
      <dl>
        <dt>Plant</dt>
        <dd>{task.plantName}</dd>
        <dt>Due date</dt>
        <dd>{task.dueDate}</dd>
        <dt>Status</dt>
        <dd>{task.isCompleted ? "Completed" : "Open"}</dd>
        <dt>Category</dt>
        <dd>{task.category ?? "—"}</dd>
        <dt>Description</dt>
        <dd>{task.description ?? "—"}</dd>
        <dt>Assignee ID</dt>
        <dd>{task.assigneeId ?? "—"}</dd>
        <dt>Outage ID</dt>
        <dd>{task.outageId ?? "—"}</dd>
        <dt>Task ID</dt>
        <dd>{task.id}</dd>
      </dl>
    </section>
  );
}
