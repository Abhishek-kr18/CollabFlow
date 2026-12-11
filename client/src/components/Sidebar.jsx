import {
  Layers,
  LayoutDashboard,
  FolderOpen,
  ListTodo,
  Activity,
  Users,
  Settings,
  LogOut,
} from "lucide-react";

import { useNavigate, useLocation } from "react-router-dom";

import "./Sidebar.css";

function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();

  const currentPath = location.pathname;

  const handleLogout = () => {
    sessionStorage.removeItem("token");
    navigate("/login");
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <Layers size={30} />
        <h2>CollabFlow</h2>
      </div>

      <p className="sidebar-label">WORKSPACE</p>

      <nav className="sidebar-menu">
        {/* DASHBOARD */}

        <button
          className={`sidebar-link ${
            currentPath === "/dashboard" ? "active" : ""
          }`}
          onClick={() => navigate("/dashboard")}
        >
          <LayoutDashboard size={20} />
          Dashboard
        </button>

        {/* PROJECTS */}

        {/* PROJECTS */}

        <button
          className={`sidebar-link ${
            currentPath.startsWith("/projects") ? "active" : ""
          }`}
          onClick={() => navigate("/projects")}
        >
          <FolderOpen size={20} />
          Projects
        </button>

        {/* MY TASKS */}

        <button
          className={`sidebar-link ${
            currentPath === "/my-tasks" ? "active" : ""
          }`}
          onClick={() => navigate("/my-tasks")}
        >
          <ListTodo size={20} />
          My Tasks
        </button>

        {/* ACTIVITY LOGS */}

        <button
          className={`sidebar-link ${
            currentPath === "/activities" ? "active" : ""
          }`}
          onClick={() => navigate("/activities")}
        >
          <Activity size={20} />
          Activity Logs
        </button>

        {/* TEAM */}

        {/* TEAM */}
        <button
          className={`sidebar-link ${currentPath === "/team" ? "active" : ""}`}
          onClick={() => navigate("/team")}
        >
          <Users size={20} />
          Team
        </button>

        {/* SETTINGS */}

        <button
          className={`sidebar-link ${
            currentPath === "/settings" ? "active" : ""
          }`}
          onClick={() => navigate("/settings")}
        >
          <Settings size={20} />
          Settings
        </button>
      </nav>

      {/* LOGOUT */}

      <button className="sidebar-logout" onClick={handleLogout}>
        <LogOut size={20} />
        Logout
      </button>
    </aside>
  );
}

export default Sidebar;
