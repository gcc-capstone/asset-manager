import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import "@fullcalendar/react/skeleton.css";
import type { Task } from "../../types/Task";

type TaskCalendarProps = {
  tasks: Task[];
  onTaskClick: (taskId: string) => void;
};

export default function TaskCalendar({ tasks, onTaskClick }: TaskCalendarProps) {
  return (
    <FullCalendar
      plugins={[dayGridPlugin]}
      initialView="dayGridMonth"
      headerToolbar={{ left: "prev,next today", center: "title", right: "" }}
      titleFormat={{ year: "numeric", month: "long" }}
      eventClick={(info) => onTaskClick(info.event.id)}
      events={tasks.map((task) => ({
        id: task.id,
        title: task.title ?? "Untitled task",
        start: task.dueDate,
        allDay: true,
        className: task.isCompleted ? "completed-task" : "",
      }))}
    />
  );
}
