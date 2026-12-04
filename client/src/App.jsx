import MyTasks from "./pages/MyTasks";
import ProjectTeam from "./pages/ProjectTeam";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import ProjectTasks from "./pages/ProjectTasks";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/projects/:projectId/tasks" element={<ProjectTasks />} />
        <Route path="/projects/:projectId/team" element={<ProjectTeam />} />
        <Route path="/" element={<Navigate to="/login" replace />} />

        <Route path="/my-tasks" element={<MyTasks />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
