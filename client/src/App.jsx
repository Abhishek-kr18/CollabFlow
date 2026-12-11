import Projects from "./pages/Projects";
import Team from "./pages/Team";
import Settings from "./pages/Settings";
import { useEffect } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";

import MyTasks from "./pages/MyTasks";
import ProjectTeam from "./pages/ProjectTeam";
import ProjectTasks from "./pages/ProjectTasks";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ActivityLogs from "./pages/ActivityLogs";

// Import Socket.IO services
import { connectSocket, disconnectSocket } from "./services/socket";

// MANAGE SOCKET CONNECTION
function SocketManager() {
  const location = useLocation();

  useEffect(() => {
    const token = sessionStorage.getItem("token");

    const isPublicPage = ["/", "/login", "/signup"].includes(location.pathname);

    if (token && !isPublicPage) {
      connectSocket();
    } else {
      disconnectSocket();
    }
  }, [location.pathname]);

  // DISCONNECT WHEN APP UNMOUNTS
  useEffect(() => {
    return () => {
      disconnectSocket();
    };
  }, []);

  return null;
}

// MAIN APPLICATION
function App() {
  return (
    <BrowserRouter>
      {/* SOCKET CONNECTION MANAGER */}
      <SocketManager />

      <Routes>
        <Route path="/projects/:projectId/tasks" element={<ProjectTasks />} />

        <Route path="/projects/:projectId/team" element={<ProjectTeam />} />

        <Route path="/" element={<Navigate to="/login" replace />} />

        <Route path="/my-tasks" element={<MyTasks />} />

        <Route path="/signup" element={<Signup />} />

        <Route path="/login" element={<Login />} />

        <Route path="/dashboard" element={<Dashboard />} />

        <Route path="/activities" element={<ActivityLogs />} />

        <Route path="/projects" element={<Projects />} />
        <Route path="/team" element={<Team />} />
        <Route path="/settings" element={<Settings />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
