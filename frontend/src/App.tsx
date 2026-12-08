import { BrowserRouter, Routes, Route } from "react-router-dom";
import LoginPage from "./pages/LoginPage";
import ManagerDashboardPage from "./pages/ManagerDashboardPage";
import OutagePage from "./pages/OutagePage";
 
export default function App() {
  // Define the possible routes (URL paths) in our application.
  // Each route specifies which component to render for that URL.
  // React Router determines which route matches the current URL.
 
  return (
    <BrowserRouter>
      <Routes>
        {/* Default entry point into the application */}
        <Route path="/" element={<LoginPage />} />
 
        {/* Manager's dashboard */}
        <Route path="/manager-dashboard" element={<ManagerDashboardPage />} />
 
        {/* Temporary route for displaying an outage */}
        {/* TODO: Use a dynamic route to identify a specific outage. */}
        <Route path="/outages" element={<OutagePage />} />
 
        {/* TODO: Add routes for the remaining application pages. */}
      </Routes>
    </BrowserRouter>
  );
}