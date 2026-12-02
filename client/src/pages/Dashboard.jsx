
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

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

  // Edit and Delete states
  const [editingId, setEditingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Logout
  const handleLogout = () => {
    sessionStorage.removeItem("token");
    navigate("/login", { replace: true });
  };

  // Load profile and projects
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
          Authorization: `Bearer ${token}`
        };

        const [profileResponse, projectsResponse] =
          await Promise.all([
            api.get("/auth/profile", { headers }),
            api.get("/projects", { headers })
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

  // Create or Update Project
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
        Authorization: `Bearer ${token}`
      };

      const projectData = {
        name: name.trim(),
        description: description.trim()
      };

      if (editingId) {
        // Update existing project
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
        // Create new project
        const response = await api.post(
          "/projects",
          projectData,
          { headers }
        );

        setProjects((previous) => [
          response.data.project,
          ...previous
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

  // Edit Project
  const handleEditProject = (project) => {
    setEditingId(project._id);
    setName(project.name);
    setDescription(project.description || "");
    setProjectError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };

  // Cancel Editing
  const handleCancelEdit = () => {
    setEditingId(null);
    setName("");
    setDescription("");
    setProjectError("");
    setSuccess("");
  };

  // Delete Project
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
          Authorization: `Bearer ${token}`
        }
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

  const styles = {
    container: {
      maxWidth: "1100px",
      margin: "0 auto",
      padding: "32px 20px",
      fontFamily: "Arial, sans-serif",
      color: "#1e293b"
    },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: "16px",
      marginBottom: "30px"
    },
    card: {
      padding: "24px",
      border: "1px solid #ddd",
      borderRadius: "12px",
      marginBottom: "24px",
      backgroundColor: "#fff",
      boxShadow: "0 2px 8px rgba(0,0,0,0.05)"
    },
    input: {
      width: "100%",
      padding: "12px",
      marginBottom: "12px",
      border: "1px solid #ccc",
      borderRadius: "6px",
      boxSizing: "border-box",
      fontFamily: "inherit"
    },
    button: {
      padding: "12px 20px",
      border: "none",
      borderRadius: "6px",
      backgroundColor: "#2563eb",
      color: "white",
      cursor: "pointer"
    },
    grid: {
      display: "grid",
      gridTemplateColumns:
        "repeat(auto-fit, minmax(250px, 1fr))",
      gap: "16px"
    },
    actions: {
      display: "flex",
      gap: "10px",
      flexWrap: "wrap",
      marginTop: "20px"
    }
  };

  const busy = saving || deletingId !== null;

  if (loading) {
    return (
      <div style={styles.container}>
        <p>Loading your dashboard...</p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1>CollabFlow Dashboard</h1>

        <button
          onClick={handleLogout}
          style={{
            ...styles.button,
            backgroundColor: "#dc2626"
          }}
        >
          Logout
        </button>
      </header>

      {error && (
        <p role="alert" style={{ color: "red" }}>
          {error}
        </p>
      )}

      {user && (
        <section style={styles.card}>
          <h2>Welcome, {user.name}!</h2>
          <p>Email: {user.email}</p>
          <p>You are successfully logged in.</p>
        </section>
      )}

      {projectError && (
        <p role="alert" style={{ color: "red" }}>
          {projectError}
        </p>
      )}

      {success && (
        <p role="status" style={{ color: "green" }}>
          {success}
        </p>
      )}

      <section style={styles.card}>
        <h2>
          {editingId
            ? "Edit Project"
            : "Create New Project"}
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
              minHeight: "100px"
            }}
          />

          <div style={styles.actions}>
            <button
              type="submit"
              disabled={busy || !user}
              style={{
                ...styles.button,
                opacity: busy ? 0.6 : 1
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
                  backgroundColor: "#64748b"
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section>
        <h2>My Projects ({projects.length})</h2>

        {projects.length === 0 ? (
          <p>No projects yet. Create your first project!</p>
        ) : (
          <div style={styles.grid}>
            {projects.map((project) => (
              <article
                key={project._id}
                style={{
                  ...styles.card,
                  marginBottom: 0
                }}
              >
                <h3>{project.name}</h3>

                <p>
                  {project.description ||
                    "No description provided."}
                </p>

                <p>
                  <strong>Status:</strong>{" "}
                  {project.status || "Not specified"}
                </p>

                <div style={styles.actions}>
                  <button
  type="button"
  onClick={() => navigate(`/projects/${project._id}/tasks`)}
  disabled={busy}
  style={{
    ...styles.button,
    backgroundColor: "#16a34a"
  }}
>
  View Tasks
</button>
                  <button
                    onClick={() =>
                      handleEditProject(project)
                    }
                    disabled={busy}
                    style={{
                      ...styles.button,
                      backgroundColor: "#2563eb"
                    }}
                  >
                    Edit
                  </button>

                  <button
                    onClick={() =>
                      handleDeleteProject(project._id)
                    }
                    disabled={busy}
                    style={{
                      ...styles.button,
                      backgroundColor: "#dc2626"
                    }}
                  >
                    {deletingId === project._id
                      ? "Deleting..."
                      : "Delete"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default Dashboard;
