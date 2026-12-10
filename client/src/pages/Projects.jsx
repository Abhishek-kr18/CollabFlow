import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FolderOpen,
  Plus,
  Search,
  Pencil,
  Trash2,
  Users,
  ListTodo,
  X,
  RefreshCw,
  CalendarDays,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

import api from "../services/api";
import socket from "../services/socket";
import Sidebar from "../components/Sidebar";
import "./Projects.css";

const getId = (value) => {
  return String(value?._id || value?.id || value || "");
};

function Projects() {
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [user, setUser] = useState(null);
  const [progress, setProgress] = useState({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  // AUTHORIZATION

  const getAuthConfig = () => {
    const token = sessionStorage.getItem("token");

    return {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };
  };

  const handleError = (err, message) => {
    if (err.response?.status === 401) {
      sessionStorage.removeItem("token");
      navigate("/login");
      return;
    }

    setError(err.response?.data?.message || message);
  };

  // CHECK PROJECT OWNERSHIP

  const isOwner = (project) => {
    return Boolean(user) && getId(project.owner) === getId(user);
  };

  // FETCH PROJECTS AND TASK PROGRESS

  const fetchProjects = async () => {
    const token = sessionStorage.getItem("token");

    if (!token) {
      navigate("/login");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const config = getAuthConfig();

      const [projectResponse, profileResponse] = await Promise.all([
        api.get("/projects", config),
        api.get("/auth/profile", config),
      ]);

      const projectList =
        projectResponse.data.projects ||
        (Array.isArray(projectResponse.data) ? projectResponse.data : []);

      const currentUser = profileResponse.data.user || profileResponse.data;

      setProjects(projectList);
      setUser(currentUser);

      // FETCH TASKS FOR EACH PROJECT

      const results = await Promise.allSettled(
        projectList.map(async (project) => {
          const response = await api.get(
            `/tasks/project/${project._id}`,
            config,
          );

          const tasks = response.data.tasks || [];

          const completed = tasks.filter(
            (task) => task.status === "completed",
          ).length;

          const percentage =
            tasks.length === 0
              ? 0
              : Math.round((completed / tasks.length) * 100);

          return {
            id: project._id,
            total: tasks.length,
            completed,
            percentage,
          };
        }),
      );

      const progressData = {};

      results.forEach((result) => {
        if (result.status === "fulfilled") {
          progressData[result.value.id] = result.value;
        }
      });

      setProgress(progressData);
    } catch (err) {
      handleError(err, "Failed to fetch projects.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let refreshTimer;

    fetchProjects();

    const handleProjectsUpdate = () => {
      console.log("Real-time projects update received");

      clearTimeout(refreshTimer);

      refreshTimer = setTimeout(() => {
        fetchProjects();
      }, 150);
    };

    socket.on("projects-updated", handleProjectsUpdate);

    socket.on("project-access-granted", handleProjectsUpdate);

    socket.on("project-access-revoked", handleProjectsUpdate);

    socket.on("project-progress-updated", handleProjectsUpdate);

    socket.on("connect", handleProjectsUpdate);

    return () => {
      clearTimeout(refreshTimer);

      socket.off("projects-updated", handleProjectsUpdate);

      socket.off("project-access-granted", handleProjectsUpdate);

      socket.off("project-access-revoked", handleProjectsUpdate);

      socket.off("project-progress-updated", handleProjectsUpdate);

      socket.off("connect", handleProjectsUpdate);
    };
  }, []);

  // OPEN CREATE PROJECT FORM

  const openCreateForm = () => {
    setEditingId(null);
    setName("");
    setDescription("");
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // OPEN EDIT PROJECT FORM

  const openEditForm = (project) => {
    if (!isOwner(project)) return;

    setEditingId(project._id);
    setName(project.name);
    setDescription(project.description || "");
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // CLOSE FORM

  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingId(null);
    setName("");
    setDescription("");
    setError("");
  };

  // CREATE OR UPDATE PROJECT

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!name.trim()) {
      setError("Project name is required.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const projectData = {
        name: name.trim(),
        description: description.trim(),
      };

      if (editingId) {
        await api.put(`/projects/${editingId}`, projectData, getAuthConfig());

        setSuccess("Project updated successfully.");
      } else {
        await api.post("/projects", projectData, getAuthConfig());

        setSuccess("Project created successfully.");
      }

      setShowForm(false);
      setEditingId(null);
      setName("");
      setDescription("");

      await fetchProjects();
    } catch (err) {
      handleError(err, "Failed to save project.");
    } finally {
      setSaving(false);
    }
  };

  // DELETE PROJECT

  const handleDelete = async (project) => {
    if (!isOwner(project)) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${project.name}"?`,
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await api.delete(`/projects/${project._id}`, getAuthConfig());

      setSuccess("Project deleted successfully.");

      await fetchProjects();
    } catch (err) {
      handleError(err, "Failed to delete project.");
    }
  };

  // SEARCH AND FILTER PROJECTS

  const filteredProjects = projects.filter((project) => {
    const query = searchQuery.trim().toLowerCase();

    const matchesSearch = [project.name, project.description]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(query);

    const matchesFilter =
      filter === "all" ||
      (filter === "owned" && isOwner(project)) ||
      (filter === "shared" && !isOwner(project));

    return matchesSearch && matchesFilter;
  });

  // PROJECT STATISTICS

  const ownedProjects = projects.filter(isOwner).length;

  const sharedProjects = projects.length - ownedProjects;

  const completedProjects = projects.filter((project) => {
    const data = progress[project._id];

    return data?.total > 0 && data.percentage === 100;
  }).length;

  const stats = [
    {
      label: "Total Projects",
      value: projects.length,
      icon: FolderOpen,
      color: "purple",
    },
    {
      label: "Owned Projects",
      value: ownedProjects,
      icon: FolderOpen,
      color: "blue",
    },
    {
      label: "Shared Projects",
      value: sharedProjects,
      icon: Users,
      color: "orange",
    },
    {
      label: "Completed Projects",
      value: completedProjects,
      icon: CheckCircle,
      color: "green",
    },
  ];

  return (
    <div className="projects-layout">
      <Sidebar />

      <main className="projects-main">
        {/* PAGE HEADER */}

        <div className="projects-header">
          <div>
            <h1>Projects</h1>
            <p>Manage and organize all your projects.</p>
          </div>

          <div className="projects-header-actions">
            <button
              className="projects-refresh-btn"
              onClick={fetchProjects}
              disabled={loading || saving}
              aria-label="Refresh projects"
            >
              <RefreshCw size={18} className={loading ? "projects-spin" : ""} />
            </button>

            <button
              className="projects-primary-btn"
              onClick={openCreateForm}
              disabled={saving}
            >
              <Plus size={20} />
              New Project
            </button>
          </div>
        </div>

        {/* SUCCESS MESSAGE */}

        {success && (
          <div className="projects-success">
            <CheckCircle size={20} />
            <span>{success}</span>

            <button
              onClick={() => setSuccess("")}
              aria-label="Dismiss success message"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {/* ERROR MESSAGE */}

        {error && !showForm && (
          <div className="projects-error">
            <AlertCircle size={20} />
            <span>{error}</span>

            <button
              onClick={() => setError("")}
              aria-label="Dismiss error message"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {/* STATISTICS CARDS */}

        <div className="projects-stats-grid">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div className="projects-stat-card" key={stat.label}>
                <div className={`projects-stat-icon ${stat.color}`}>
                  <Icon size={24} />
                </div>

                <div>
                  <p>{stat.label}</p>
                  <h2>{stat.value}</h2>
                </div>
              </div>
            );
          })}
        </div>

        {/* SEARCH AND FILTERS */}

        <div className="projects-filter-bar">
          <div className="projects-search">
            <Search size={20} />

            <input
              type="text"
              placeholder="Search projects..."
              aria-label="Search projects"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="projects-filter-tabs">
            {[
              ["all", "All Projects"],
              ["owned", "Owned"],
              ["shared", "Shared"],
            ].map(([value, label]) => (
              <button
                key={value}
                className={filter === value ? "active" : ""}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* PROJECT LIST */}

        <div className="projects-section-header">
          <h2>Your Projects</h2>

          <span>{filteredProjects.length} projects</span>
        </div>

        {loading ? (
          <div className="projects-empty">
            <RefreshCw size={40} className="projects-spin" />

            <h3>Loading projects...</h3>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="projects-empty">
            <FolderOpen size={48} />

            <h3>{error ? "Unable to load projects" : "No projects found"}</h3>

            <p>
              {error
                ? "Refresh the page to try again."
                : "Create a new project or change your filters."}
            </p>

            <button
              className="projects-primary-btn"
              onClick={error ? fetchProjects : openCreateForm}
            >
              {error ? <RefreshCw size={18} /> : <Plus size={18} />}

              {error ? "Try Again" : "New Project"}
            </button>
          </div>
        ) : (
          <div className="projects-grid">
            {filteredProjects.map((project) => {
              const owner = isOwner(project);

              const taskProgress = progress[project._id];

              return (
                <div className="projects-card" key={project._id}>
                  {/* CARD HEADER */}

                  <div className="projects-card-top">
                    <div className="projects-folder-icon">
                      <FolderOpen size={26} />
                    </div>

                    <span
                      className={`projects-role ${owner ? "owner" : "member"}`}
                    >
                      {owner ? "Owner" : "Member"}
                    </span>

                    {owner && (
                      <div className="projects-card-actions">
                        <button
                          className="projects-edit-btn"
                          onClick={() => openEditForm(project)}
                          title="Edit project"
                          aria-label="Edit project"
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          className="projects-delete-btn"
                          onClick={() => handleDelete(project)}
                          title="Delete project"
                          aria-label="Delete project"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* PROJECT INFORMATION */}

                  <h3>{project.name}</h3>

                  <p className="projects-description">
                    {project.description || "No description provided."}
                  </p>

                  {/* TASK PROGRESS */}

                  <div className="projects-progress">
                    <div className="projects-progress-header">
                      <span>Project Progress</span>

                      <strong>
                        {taskProgress
                          ? `${taskProgress.percentage}%`
                          : "Unavailable"}
                      </strong>
                    </div>

                    <div className="projects-progress-track">
                      <div
                        className="projects-progress-fill"
                        style={{
                          width: `${taskProgress?.percentage || 0}%`,
                        }}
                      />
                    </div>

                    <p>
                      {taskProgress
                        ? `${taskProgress.completed} of ${taskProgress.total} tasks completed`
                        : "Task progress could not be loaded"}
                    </p>
                  </div>

                  {/* PROJECT METADATA */}

                  <div className="projects-card-meta">
                    <span>
                      <Users size={16} />
                      {(project.members?.length || 0) + 1} Members
                    </span>

                    <span>
                      <CalendarDays size={16} />

                      {project.createdAt
                        ? new Date(project.createdAt).toLocaleDateString(
                            "en-IN",
                            {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            },
                          )
                        : "Unknown date"}
                    </span>
                  </div>

                  {/* CARD FOOTER */}

                  <div className="projects-card-footer">
                    <button
                      className="projects-view-tasks"
                      onClick={() => navigate(`/projects/${project._id}/tasks`)}
                    >
                      <ListTodo size={18} />
                      View Tasks
                    </button>

                    <button
                      className="projects-manage-team"
                      onClick={() => navigate(`/projects/${project._id}/team`)}
                    >
                      <Users size={18} />

                      {owner ? "Manage Team" : "View Team"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* CREATE / EDIT PROJECT MODAL */}

        {showForm && (
          <div className="projects-modal-overlay" onClick={closeForm}>
            <div
              className="projects-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="projects-modal-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="projects-modal-header">
                <h2 id="projects-modal-title">
                  {editingId ? "Edit Project" : "Create New Project"}
                </h2>

                <button
                  onClick={closeForm}
                  disabled={saving}
                  aria-label="Close form"
                >
                  <X size={22} />
                </button>
              </div>

              {error && (
                <div className="projects-error">
                  <AlertCircle size={18} />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div className="projects-form-group">
                  <label htmlFor="project-name">Project Name</label>

                  <input
                    id="project-name"
                    type="text"
                    placeholder="Enter project name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    autoFocus
                  />
                </div>

                <div className="projects-form-group">
                  <label htmlFor="project-description">Description</label>

                  <textarea
                    id="project-description"
                    placeholder="Enter project description"
                    rows={5}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div className="projects-modal-footer">
                  <button
                    type="button"
                    className="projects-cancel-btn"
                    onClick={closeForm}
                    disabled={saving}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="projects-primary-btn"
                    disabled={saving}
                  >
                    {saving
                      ? "Saving..."
                      : editingId
                        ? "Save Changes"
                        : "Create Project"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default Projects;
