import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import "@fullcalendar/react/skeleton.css";

type TaskCalendarProps = {
  tasks: {
    id: string;
    title: string | null;
    dueDate: string;
    isCompleted: number;
  }[];
};

export default function TaskCalendar({ tasks }: TaskCalendarProps) {
  return (
    <FullCalendar
      plugins={[dayGridPlugin]}
      initialView="dayGridMonth"
      headerToolbar={{ left: "prev,next today", center: "title", right: "" }}
      titleFormat={{ year: "numeric", month: "long" }}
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
