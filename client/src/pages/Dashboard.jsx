import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import api from "../services/api";
import "./Dashboard.css";

import {
  FolderOpen,
  FileText,
  FilePlus,
  Users,
  Pencil,
  Trash2,
  ListTodo,
} from "lucide-react";

function Dashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [projectError, setProjectError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Logout
  const handleLogout = () => {
    sessionStorage.removeItem("token");
    navigate("/login", { replace: true });
  };

  // Fetch user profile and projects
  useEffect(() => {
    const token = sessionStorage.getItem("token");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    let active = true;

    const loadDashboard = async () => {
      try {
        const headers = {
          Authorization: `Bearer ${token}`,
        };

        const [profileResponse, projectsResponse] =
          await Promise.all([
            api.get("/auth/profile", { headers }),
            api.get("/projects", { headers }),
          ]);

        if (!active) return;

        setUser(profileResponse.data.user);
        setProjects(projectsResponse.data.projects || []);
      } catch (err) {
        if (!active) return;

        if (err.response?.status === 401) {
          sessionStorage.removeItem("token");
          navigate("/login", { replace: true });
        } else {
          setError("Unable to load dashboard. Try refreshing.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDashboard();

    return () => {
      active = false;
    };
  }, [navigate]);

  // Create or update project
  const handleSaveProject = async (e) => {
    e.preventDefault();

    setProjectError("");
    setSuccess("");

    if (!name.trim()) {
      setProjectError("Project name is required.");
      return;
    }

    const token = sessionStorage.getItem("token");

    if (!token) {
      handleLogout();
      return;
    }

    setSaving(true);

    try {
      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const projectData = {
        name: name.trim(),
        description: description.trim(),
      };

      if (editingId) {
        const response = await api.put(
          `/projects/${editingId}`,
          projectData,
          { headers }
        );

        setProjects((previous) =>
          previous.map((project) =>
            project._id === editingId
              ? response.data.project
              : project
          )
        );

        setSuccess("Project updated successfully!");
      } else {
        const response = await api.post(
          "/projects",
          projectData,
          { headers }
        );

        setProjects((previous) => [
          response.data.project,
          ...previous,
        ]);

        setSuccess("Project created successfully!");
      }

      setName("");
      setDescription("");
      setEditingId(null);
    } catch (err) {
      if (err.response?.status === 401) {
        handleLogout();
        return;
      }

      setProjectError(
        err.response?.data?.message ||
          "Failed to save project."
      );
    } finally {
      setSaving(false);
    }
  };

  // Check whether logged-in user owns the project
  const isProjectOwner = (project) => {
    const userId = user?._id || user?.id;

    const ownerId =
      project.owner?._id ||
      project.owner?.id ||
      project.owner;

    return Boolean(
      userId &&
        ownerId &&
        String(userId) === String(ownerId)
    );
  };

  // Edit project
  const handleEditProject = (project) => {
    setEditingId(project._id);
    setName(project.name);
    setDescription(project.description || "");
    setProjectError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Cancel editing
  const handleCancelEdit = () => {
    setEditingId(null);
    setName("");
    setDescription("");
    setProjectError("");
    setSuccess("");
  };

  // Delete project
  const handleDeleteProject = async (projectId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this project?"
    );

    if (!confirmed) return;

    const token = sessionStorage.getItem("token");

    if (!token) {
      handleLogout();
      return;
    }

    setDeletingId(projectId);
    setProjectError("");
    setSuccess("");

    try {
      await api.delete(`/projects/${projectId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setProjects((previous) =>
        previous.filter(
          (project) => project._id !== projectId
        )
      );

      if (editingId === projectId) {
        handleCancelEdit();
      }

      setSuccess("Project deleted successfully!");
    } catch (err) {
      if (err.response?.status === 401) {
        handleLogout();
        return;
      }

      setProjectError(
        err.response?.data?.message ||
          "Failed to delete project."
      );
    } finally {
      setDeletingId(null);
    }
  };

  // Existing dashboard styles
  const styles = {
    container: {
      maxWidth: "1100px",
      margin: "0 auto",
      padding: "32px 20px",
      fontFamily: "Arial, sans-serif",
      color: "#1e293b",
    },

    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: "16px",
      marginBottom: "30px",
    },

    card: {
      padding: "24px",
      border: "1px solid #ddd",
      borderRadius: "12px",
      marginBottom: "24px",
      backgroundColor: "#fff",
      boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
    },

    input: {
      width: "100%",
      padding: "12px",
      marginBottom: "12px",
      border: "1px solid #ccc",
      borderRadius: "6px",
      boxSizing: "border-box",
      fontFamily: "inherit",
    },

    button: {
      padding: "12px 20px",
      border: "none",
      borderRadius: "6px",
      backgroundColor: "#2563eb",
      color: "white",
      cursor: "pointer",
    },

    grid: {
      display: "grid",
      gridTemplateColumns:
        "repeat(auto-fit, minmax(250px, 1fr))",
      gap: "16px",
    },

    actions: {
      display: "flex",
      gap: "10px",
      flexWrap: "wrap",
      marginTop: "20px",
    },
  };

  const busy = saving || deletingId !== null;

  const totalProjects = projects.length;

  const describedProjects = projects.filter(
    (project) => project.description?.trim()
  ).length;

  const undescribedProjects =
    totalProjects - describedProjects;

  // Loading screen
  if (loading) {
    return (
      <div style={styles.container}>
        <p>Loading your dashboard...</p>
      </div>
    );
  }

  // Main dashboard
  return (
    <div className="dashboard-layout">
      <Sidebar />

      <main className="dashboard-content">
        {/* Dashboard header */}

        <header className="dashboard-header">
          <div>
            <h1>Dashboard</h1>
            <p>Manage your projects and workspace.</p>
          </div>

          {user && (
            <div className="dashboard-profile">
              <div className="profile-avatar">
                {user.name?.charAt(0).toUpperCase()}
              </div>

              <div>
                <h4>{user.name}</h4>
                <p>{user.email}</p>
              </div>
            </div>
          )}
        </header>

        {/* Error message */}

        {error && (
          <p role="alert" style={{ color: "red" }}>
            {error}
          </p>
        )}

        {/* Welcome banner */}

        {user && (
          <section className="welcome-banner">
            <h2>Welcome back, {user.name}!</h2>
            <p>
              Organize your work and bring your ideas to life.
            </p>
          </section>
        )}

        {/* Dashboard statistics */}

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon purple">
              <FolderOpen size={24} />
            </div>

            <h2>{totalProjects}</h2>
            <p>Total Projects</p>
          </div>

          <div className="stat-card">
            <div className="stat-icon green">
              <FileText size={24} />
            </div>

            <h2>{describedProjects}</h2>
            <p>With Description</p>
          </div>

          <div className="stat-card">
            <div className="stat-icon orange">
              <FilePlus size={24} />
            </div>

            <h2>{undescribedProjects}</h2>
            <p>Without Description</p>
          </div>
        </section>

        {/* Project error message */}

        {projectError && (
          <p role="alert" style={{ color: "red" }}>
            {projectError}
          </p>
        )}

        {/* Success message */}

        {success && (
          <p role="status" style={{ color: "green" }}>
            {success}
          </p>
        )}

        {/* Create and edit project form */}

        <section style={styles.card}>
          <h2>
            {editingId ? "Edit Project" : "Create New Project"}
          </h2>

          <form onSubmit={handleSaveProject}>
            <input
              type="text"
              placeholder="Project Name"
              aria-label="Project Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={styles.input}
              disabled={busy}
              required
            />

            <textarea
              placeholder="Project Description"
              aria-label="Project Description"
              value={description}
              onChange={(e) =>
                setDescription(e.target.value)
              }
              disabled={busy}
              style={{
                ...styles.input,
                minHeight: "100px",
              }}
            />

            <div style={styles.actions}>
              <button
                type="submit"
                disabled={busy || !user}
                style={{
                  ...styles.button,
                  opacity: busy ? 0.6 : 1,
                }}
              >
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Update Project"
                  : "Create Project"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  disabled={busy}
                  style={{
                    ...styles.button,
                    backgroundColor: "#64748b",
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Project list */}

        <section className="projects-section">
          <div className="projects-header">
            <div>
              <h2>My Projects</h2>
              <p>Manage and track your projects.</p>
            </div>

            <span className="project-count">
              {projects.length} Projects
            </span>
          </div>

          {projects.length === 0 ? (
            <div className="empty-projects">
              <FolderOpen size={48} />
              <h3>No projects yet</h3>
              <p>Create your first project to get started.</p>
            </div>
          ) : (
            <div className="projects-grid">
              {projects.map((project) => {
                const isOwner = isProjectOwner(project);

                return (
                  <article
                    key={project._id}
                    className="project-card"
                  >
                    <div className="project-card-top">
                      <div className="project-card-icon">
                        <FolderOpen size={26} />
                      </div>

                      {/* Status and role badges */}

                      <div className="project-badges">
                        <span className="project-status">
                          {project.status || "Project"}
                        </span>

                        <span
                          className={`project-role ${
                            isOwner
                              ? "owner-role"
                              : "member-role"
                          }`}
                        >
                          {isOwner ? "Owner" : "Member"}
                        </span>
                      </div>
                    </div>

                    <h3>{project.name}</h3>

                    <p className="project-description">
                      {project.description ||
                        "No description provided."}
                    </p>

                    <div className="project-card-actions">
                      {/* View tasks - Owner and Member */}

                      <button
                        type="button"
                        className="view-tasks-btn"
                        onClick={() =>
                          navigate(
                            `/projects/${project._id}/tasks`
                          )
                        }
                        disabled={busy}
                      >
                        <ListTodo size={18} />
                        View Tasks
                      </button>

                      {/* Edit project - Owner only */}

                      {isOwner && (
                        <button
                          type="button"
                          className="edit-project-btn"
                          title="Edit Project"
                          aria-label="Edit Project"
                          onClick={() =>
                            handleEditProject(project)
                          }
                          disabled={busy}
                        >
                          <Pencil size={18} />
                        </button>
                      )}

                      {/* Manage or view team */}

                      <button
                        type="button"
                        className="manage-team-btn"
                        onClick={() =>
                          navigate(
                            `/projects/${project._id}/team`
                          )
                        }
                        disabled={busy}
                      >
                        <Users size={18} />

                        {isOwner
                          ? "Manage Team"
                          : "View Team"}
                      </button>

                      {/* Delete project - Owner only */}

                      {isOwner && (
                        <button
                          type="button"
                          className="delete-project-btn"
                          title="Delete Project"
                          aria-label="Delete Project"
                          onClick={() =>
                            handleDeleteProject(project._id)
                          }
                          disabled={busy}
                        >
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default Dashboard;