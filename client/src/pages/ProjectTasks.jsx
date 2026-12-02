import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../services/api";

function ProjectTasks() {
  const { projectId } = useParams();
  const navigate = useNavigate();

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
const [description, setDescription] = useState("");
const [priority, setPriority] = useState("medium");
const [dueDate, setDueDate] = useState("");
const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchTasks = async () => {
      const token = sessionStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      try {
        const response = await api.get(
          `/tasks/project/${projectId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        setTasks(response.data.tasks);
      } catch (err) {
        setError(
          err.response?.data?.message ||
          "Failed to fetch tasks"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchTasks();
  }, [projectId, navigate]);
  const createTask = async (e) => {
    
  e.preventDefault();
  setError("");
  setSaving(true);

  try {
    const token = sessionStorage.getItem("token");

    const response = await api.post(
      `/tasks/project/${projectId}`,
      {
        title: title.trim(),
        description,
        priority,
        dueDate: dueDate || null,
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    setTasks((prev) => [response.data.task, ...prev]);

    setTitle("");
    setDescription("");
    setPriority("medium");
    setDueDate("");

  } catch (err) {
    setError(
      err.response?.data?.message ||
      "Failed to create task"
    );
  } finally {
    setSaving(false);
  }
};
const updateTask = async (taskId, updates) => {
  setError("");

  try {
    const token = sessionStorage.getItem("token");

    const response = await api.put(
      `/tasks/${taskId}`,
      updates,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    setTasks((prev) =>
      prev.map((task) =>
        task._id === taskId
          ? response.data.task
          : task
      )
    );
  } catch (err) {
    setError(
      err.response?.data?.message ||
      "Failed to update task"
    );
  }
};
const deleteTask = async (taskId) => {
  const confirmed = window.confirm(
    "Are you sure you want to delete this task?"
  );

  if (!confirmed) return;

  setError("");

  try {
    const token = sessionStorage.getItem("token");

    await api.delete(`/tasks/${taskId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    setTasks((prev) =>
      prev.filter((task) => task._id !== taskId)
    );
  } catch (err) {
    setError(
      err.response?.data?.message ||
      "Failed to delete task"
    );
  }
};
const editTask = (task) => {
  const newTitle = window.prompt(
    "Enter task title:",
    task.title
  );

  if (!newTitle || !newTitle.trim()) return;

  const newDescription = window.prompt(
    "Enter task description:",
    task.description
  );

  if (newDescription === null) return;

  updateTask(task._id, {
    title: newTitle.trim(),
    description: newDescription,
  });
};

  return (
    <div style={{ padding: "30px" }}>
      <button onClick={() => navigate("/dashboard")}>
        Back to Dashboard
      </button>

      <h1>Project Task Management</h1>
      <form
  onSubmit={createTask}
  style={{
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    padding: "20px",
    border: "1px solid #ccc",
    borderRadius: "10px",
    marginBottom: "25px",
  }}
>
  <h2>Create New Task</h2>

  <input
    type="text"
    placeholder="Enter task title"
    value={title}
    onChange={(e) => setTitle(e.target.value)}
    required
  />

  <textarea
    placeholder="Enter task description"
    value={description}
    onChange={(e) => setDescription(e.target.value)}
  />

  <label>Priority</label>

  <select
    value={priority}
    onChange={(e) => setPriority(e.target.value)}
  >
    <option value="low">Low</option>
    <option value="medium">Medium</option>
    <option value="high">High</option>
  </select>

  <label>Due Date</label>

  <input
    type="date"
    value={dueDate}
    onChange={(e) => setDueDate(e.target.value)}
  />

  <button
    type="submit"
    disabled={saving || !title.trim()}
  >
    {saving ? "Creating..." : "Create Task"}
  </button>
</form>

      <h3>Total Tasks: {tasks.length}</h3>

      {loading && <p>Loading tasks...</p>}

      {error && (
        <p style={{ color: "red" }}>{error}</p>
      )}

      {!loading && !error && tasks.length === 0 && (
        <p>No tasks found.</p>
      )}

      {tasks.map((task) => (
        <div
          key={task._id}
          style={{
            border: "1px solid #ccc",
            borderRadius: "10px",
            padding: "20px",
            marginBottom: "15px",
          }}
        >
          <h2>{task.title}</h2>

          <p>{task.description}</p>

          <p>
            <strong>Status:</strong> {task.status}
          </p>

          <p>
            <strong>Priority:</strong> {task.priority}
          </p>

          <p>
            
            <strong>Due Date:</strong>{" "}
            {task.dueDate
              ? new Date(task.dueDate).toLocaleDateString()
              : "Not assigned"}
              <div
  style={{
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginTop: "15px",
  }}
>
  <select
    value={task.status}
    onChange={(e) =>
      updateTask(task._id, {
        status: e.target.value,
      })
    }
  >
    <option value="todo">To Do</option>
    <option value="in-progress">In Progress</option>
    <option value="completed">Completed</option>
  </select>

  <button
    onClick={() => editTask(task)}
    style={{
      backgroundColor: "#2563eb",
      color: "white",
      padding: "8px 15px",
      border: "none",
      borderRadius: "5px",
      cursor: "pointer",
    }}
  >
    Edit
  </button>

  <button
    onClick={() => deleteTask(task._id)}
    style={{
      backgroundColor: "#dc2626",
      color: "white",
      padding: "8px 15px",
      border: "none",
      borderRadius: "5px",
      cursor: "pointer",
    }}
  >
    Delete
  </button>
</div>
          </p>
        </div>
      ))}
    </div>
  );
}

export default ProjectTasks;