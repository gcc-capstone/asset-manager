export type Task = {
  id: string;
  title: string | null;
  plantName?: string;
  dueDate: string;
  isCompleted: number;
  category: string | null;
  description: string | null;
  outageId: string | null;
  assigneeId: string | null;
};
