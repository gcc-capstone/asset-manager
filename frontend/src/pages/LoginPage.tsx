import { useState } from "react";
import ManagerDashboardPage from "./ManagerDashboardPage";
import OutagePage from "./OutagePage";
 
export default function LoginPage() {
  // TODO: Replace temporary state-based navigation with React Router.
  const [page, setPage] = useState("login");
 
  // Render a different component based on the current state.
  if (page === "manager-dashboard") {
    return <ManagerDashboardPage />;
  }
 
  if (page === "outage") {
    return <OutagePage />;
  }
 
  return (
    <div>
      <h1>Login Page</h1>
 
      {/* TODO: Remove temporary development navigation buttons.
          Implement real authentication and role-based navigation.
          Users should access specific outages through their
          dashboard or other authorized application screens. */}
 
      <button onClick={() => setPage("manager-dashboard")}>
        Manager Dashboard
      </button>
 
      <button onClick={() => setPage("outage")}>
        Outage
      </button>
    </div>
  );
}