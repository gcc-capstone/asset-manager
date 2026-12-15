import { useState, type FormEvent } from "react";

type TaskCreationFormProps = {
  onClose: () => void;
  onCreate: (task: {
    title: string;
    outageId: string;
    dueDate: string;
    category: string | null;
    description: string | null;
  }) => Promise<void>;
};

export default function TaskCreationForm({ onClose, onCreate }: TaskCreationFormProps) {
  const [title, setTitle] = useState("");
  const [outageId, setOutageId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onCreate({
      title,
      outageId,
      dueDate,
      category: category || null,
      description: description || null,
    });
  };

  return (
    <div className="task-form-overlay" role="presentation">
      <form className="task-creation-form" onSubmit={submit}>
        <div className="task-form-header">
          <h2>Add task</h2>
          <button type="button" onClick={onClose}>Close</button>
        </div>
        <label>
          Title
          <input required value={title} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <label>
          Outage ID
          <input required value={outageId} onChange={(event) => setOutageId(event.target.value)} />
        </label>
        <label>
          Due date
          <input required type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
        </label>
        <label>
          Category
          <input value={category} onChange={(event) => setCategory(event.target.value)} />
        </label>
        <label>
          Description
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        <button type="submit">Create task</button>
      </form>
    </div>
  );
}
