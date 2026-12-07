import { Link } from "react-router-dom";
 
export default function LoginPage() {
  return (
    <div>
      <h1>Login Page</h1>
 
      {/* TODO: Remove temporary development navigation links.
          Implement proper authentication and role-based navigation.
          Users should access specific outages through their
          dashboard or other authorized application screens. */}
 
      <p>
        <Link to="/manager-dashboard">Manager Dashboard</Link>
      </p>
 
      <p>
        <Link to="/outages">Outage Page</Link>
      </p>
    </div>
  );
}
