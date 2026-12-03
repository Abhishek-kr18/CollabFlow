import {
  Layers,
  LayoutDashboard,
  FolderOpen,
  ListTodo,
  Users,
  Settings,
  LogOut,
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import "./Sidebar.css";

function Sidebar() {
  const navigate = useNavigate();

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
        <button
          className="sidebar-link active"
          onClick={() => navigate("/dashboard")}
        >
          <LayoutDashboard size={20} />
          Dashboard
        </button>

        <button
          className="sidebar-link"
          onClick={() => navigate("/dashboard")}
        >
          <FolderOpen size={20} />
          Projects
        </button>

        <button className="sidebar-link" disabled>
          <ListTodo size={20} />
          My Tasks
        </button>

        <button className="sidebar-link" disabled>
          <Users size={20} />
          Team
        </button>

        <button className="sidebar-link" disabled>
          <Settings size={20} />
          Settings
        </button>
      </nav>

      <button
        className="sidebar-logout"
        onClick={handleLogout}
      >
        <LogOut size={20} />
        Logout
      </button>
    </aside>
  );
}

export default Sidebar;