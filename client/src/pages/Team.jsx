
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  Users,
  FolderOpen,
  ClipboardList,
  CircleCheck,
  Search,
  RefreshCw,
  Mail,
  Clock,
  Circle,
  ArrowUpRight,
  AlertCircle,
} from "lucide-react";

import api from "../services/api";
import socket from "../services/socket";
import Sidebar from "../components/Sidebar";
import "./Team.css";

function Team() {
  const navigate = useNavigate();

  const [team, setTeam] = useState([]);

  const [stats, setStats] = useState({
    totalMembers: 0,
    totalProjects: 0,
    totalTasks: 0,
    completedTasks: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState("all");

  // ==============================
  // FETCH TEAM DASHBOARD
  // ==============================

  const fetchTeam = async () => {
    try {
      setLoading(true);
      setError("");

      const token = sessionStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      const response = await api.get("/team", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setTeam(response.data.team || []);

      setStats(
        response.data.stats || {
          totalMembers: 0,
          totalProjects: 0,
          totalTasks: 0,
          completedTasks: 0,
        }
      );

    } catch (error) {
      if (error.response?.status === 401) {
        sessionStorage.removeItem("token");
        navigate("/login");
        return;
      }

      setError(
        error.response?.data?.message ||
        "Unable to load team dashboard"
      );

    } finally {
      setLoading(false);
    }
  };

 
useEffect(() => {
  let refreshTimer;

  fetchTeam();

  const handleTeamUpdate = () => {
    clearTimeout(refreshTimer);

    refreshTimer = setTimeout(() => {
      fetchTeam();
    }, 150);
  };

  socket.on("projects-updated", handleTeamUpdate);

  socket.on("project-access-granted", handleTeamUpdate);

  socket.on("project-access-revoked", handleTeamUpdate);

  socket.on("project-progress-updated", handleTeamUpdate);

  socket.on("connect", handleTeamUpdate);

  return () => {
    clearTimeout(refreshTimer);

    socket.off("projects-updated", handleTeamUpdate);

    socket.off("project-access-granted", handleTeamUpdate);

    socket.off("project-access-revoked", handleTeamUpdate);

    socket.off("project-progress-updated", handleTeamUpdate);

    socket.off("connect", handleTeamUpdate);
  };
}, []);


  // ==============================
  // UNIQUE PROJECT OPTIONS
  // ==============================

  const projectOptions = Array.from(
    new Map(
      team
        .flatMap((member) => member.projects || [])
        .map((project) => [
          String(project._id),
          project,
        ])
    ).values()
  );

  // ==============================
  // SEARCH AND FILTER
  // ==============================

  const filteredTeam = team.filter((member) => {
    const query = searchQuery.trim().toLowerCase();

    const matchesSearch =
      (member.name || "")
        .toLowerCase()
        .includes(query) ||

      (member.email || "")
        .toLowerCase()
        .includes(query) ||

      (member.projects || []).some((project) =>
        (project.name || "")
          .toLowerCase()
          .includes(query)
      );

    const matchesProject =
      projectFilter === "all" ||

      (member.projects || []).some(
        (project) =>
          String(project._id) === projectFilter
      );

    return matchesSearch && matchesProject;
  });

  // ==============================
  // AVATAR COLORS
  // ==============================

  const avatarColors = [
    "#4f46e5",
    "#059669",
    "#2563eb",
    "#9333ea",
    "#ea580c",
    "#0891b2",
  ];

  const getAvatarColor = (name = "") => {
    const value = Array.from(name).reduce(
      (sum, character) =>
        sum + character.charCodeAt(0),
      0
    );

    return avatarColors[value % avatarColors.length];
  };

  const getInitials = (name = "") => {
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word.charAt(0).toUpperCase())
      .join("") || "?";
  };

  // ==============================
  // TEAM DASHBOARD UI
  // ==============================

  return (
    <div className="team-layout">

      <Sidebar />

      <main className="team-main">

        {/* HEADER */}

        <div className="team-header">

          <div>
            <h1>Team Management</h1>

            <p>
              View your collaborators, project roles
              and task progress.
            </p>
          </div>

          <button
            className="team-refresh-btn"
            onClick={fetchTeam}
            disabled={loading}
          >
            <RefreshCw size={18} />
            Refresh
          </button>

        </div>

        {/* STATISTICS */}

        <div className="team-stats">

          <div className="team-stat-card">
            <div className="team-stat-icon purple">
              <Users size={24} />
            </div>

            <div>
              <p>Total Team Members</p>
              <h2>{stats.totalMembers}</h2>
            </div>
          </div>

          <div className="team-stat-card">
            <div className="team-stat-icon blue">
              <FolderOpen size={24} />
            </div>

            <div>
              <p>Total Projects</p>
              <h2>{stats.totalProjects}</h2>
            </div>
          </div>

          <div className="team-stat-card">
            <div className="team-stat-icon orange">
              <ClipboardList size={24} />
            </div>

            <div>
              <p>Assigned Tasks</p>
              <h2>{stats.totalTasks}</h2>
            </div>
          </div>

          <div className="team-stat-card">
            <div className="team-stat-icon green">
              <CircleCheck size={24} />
            </div>

            <div>
              <p>Completed Tasks</p>
              <h2>{stats.completedTasks}</h2>
            </div>
          </div>

        </div>

        {/* SEARCH AND FILTER */}

        <div className="team-toolbar">

          <div className="team-search">
            <Search size={20} />

            <input
              type="text"
              placeholder="Search team members..."
              value={searchQuery}
              onChange={(e) =>
                setSearchQuery(e.target.value)
              }
            />
          </div>

          <select
            className="team-project-filter"
            value={projectFilter}
            onChange={(e) =>
              setProjectFilter(e.target.value)
            }
          >
            <option value="all">
              All Projects
            </option>

            {projectOptions.map((project) => (
              <option
                key={project._id}
                value={String(project._id)}
              >
                {project.name}
              </option>
            ))}
          </select>

        </div>

        {/* ERROR MESSAGE */}

        {error && (
          <div className="team-error">
            <AlertCircle size={20} />
            {error}
          </div>
        )}

        {/* LOADING */}

        {loading ? (

          <div className="team-empty">
            <RefreshCw size={36} />
            <h3>Loading team members...</h3>
          </div>

        ) : error ? null : filteredTeam.length === 0 ? (

          <div className="team-empty">
            <Users size={48} />

            <h3>No team members found</h3>

            <p>
              Try another search or add collaborators
              to your projects.
            </p>
          </div>

        ) : (

          <>

            <div className="team-section-heading">
              <h2>Team Members</h2>

              <span>
                {filteredTeam.length} members
              </span>
            </div>

            <div className="team-grid">

              {filteredTeam.map((member) => (

                <div
                  className="team-member-card"
                  key={member._id}
                >

                  {/* MEMBER PROFILE */}

                  <div className="team-member-header">

                    <div
                      className="team-avatar"
                      style={{
                        backgroundColor:
                          getAvatarColor(member.name),
                      }}
                    >
                      {getInitials(member.name)}
                    </div>

                    <div className="team-member-info">

                      <h3>{member.name}</h3>

                      <div className="team-email">
                        <Mail size={14} />
                        {member.email}
                      </div>

                      <span className="team-project-count">
                        {member.totalProjects} Projects
                      </span>

                    </div>

                  </div>

                  {/* TASK STATISTICS */}

                  <div className="team-task-stats">

                    <div className="team-task-item">
                      <ClipboardList size={18} />
                      <strong>{member.totalTasks}</strong>
                      <span>Assigned</span>
                    </div>

                    <div className="team-task-item">
                      <Circle size={18} />
                      <strong>{member.todoTasks}</strong>
                      <span>To Do</span>
                    </div>

                    <div className="team-task-item">
                      <Clock size={18} />
                      <strong>{member.inProgressTasks}</strong>
                      <span>In Progress</span>
                    </div>

                    <div className="team-task-item">
                      <CircleCheck size={18} />
                      <strong>{member.completedTasks}</strong>
                      <span>Completed</span>
                    </div>

                  </div>

                  {/* TASK PROGRESS */}

                  <div className="team-progress">

                    <div className="team-progress-header">

                      <span>Task Completion</span>

                      <strong>
                        {member.completionRate}%
                      </strong>

                    </div>

                    <div className="team-progress-track">

                      <div
                        className="team-progress-fill"
                        style={{
                          width: `${member.completionRate}%`,
                        }}
                      />

                    </div>

                    <p>
                      {member.completedTasks} of{" "}
                      {member.totalTasks} tasks completed
                    </p>

                  </div>

                  {/* PROJECT MEMBERSHIP */}

                  <div className="team-member-projects">

                    <h4>
                      <FolderOpen size={17} />
                      Projects
                    </h4>

                    {(member.projects || []).map(
                      (project) => (

                        <div
                          className="team-project-row"
                          key={project._id}
                        >

                          <div className="team-project-info">

                            <span>{project.name}</span>

                            <span
                              className={`team-role ${project.role}`}
                            >
                              {project.role}
                            </span>

                          </div>

                          <button
                            className="team-project-link"
                            title="View project team"
                            aria-label={`View team for ${project.name}`}
                            onClick={() =>
                              navigate(
                                `/projects/${project._id}/team`
                              )
                            }
                          >
                            <ArrowUpRight size={18} />
                          </button>

                        </div>

                      )
                    )}

                  </div>

                </div>

              ))}

            </div>

          </>

        )}

      </main>

    </div>
  );
}

export default Team;
