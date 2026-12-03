
import {
  ArrowLeft,
  Plus,
  Layers,
  Circle,
  Clock,
  CircleCheck,
  Search,
  CalendarDays,
  Pencil,
  Trash2,
  GripVertical,
} from "lucide-react";

import "./ProjectTasks.css";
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
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");

  // Fetch project tasks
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

  // Create task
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

  // Update task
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

  // Delete task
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

  // Edit task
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

  // Drag and drop
  const handleDragStart = (e, taskId) => {
    e.dataTransfer.setData("text/plain", taskId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e, newStatus) => {
    e.preventDefault();

    const taskId = e.dataTransfer.getData("text/plain");

    const task = tasks.find(
      (task) => task._id === taskId
    );

    if (task && task.status !== newStatus) {
      updateTask(taskId, {
        status: newStatus,
      });
    }
  };

  // Search and priority filtering
  const filteredTasks = tasks.filter((task) => {
    const query = searchQuery.trim().toLowerCase();

    const matchesSearch =
      task.title.toLowerCase().includes(query) ||
      (task.description || "")
        .toLowerCase()
        .includes(query);

    const matchesPriority =
      priorityFilter === "all" ||
      task.priority === priorityFilter;

    return matchesSearch && matchesPriority;
  });

  const filteredTodoTasks = filteredTasks.filter(
    (task) => task.status === "todo"
  );

  const filteredInProgressTasks = filteredTasks.filter(
    (task) => task.status === "in-progress"
  );

  const filteredCompletedTasks = filteredTasks.filter(
    (task) => task.status === "completed"
  );

  // Task statistics
  const todoTasks = tasks.filter(
    (task) => task.status === "todo"
  );

  const inProgressTasks = tasks.filter(
    (task) => task.status === "in-progress"
  );

  const completedTasks = tasks.filter(
    (task) => task.status === "completed"
  );

  const progressPercentage =
    tasks.length === 0
      ? 0
      : Math.round(
          (completedTasks.length / tasks.length) * 100
        );

  return (
    <div className="task-page">

      {/* Back Button */}

      <button
        className="task-back"
        onClick={() => navigate("/dashboard")}
      >
        <ArrowLeft size={18} />
        Back to Dashboard
      </button>

      {/* Page Header */}

      <header className="task-header">
        <h1>Project Task Management</h1>
        <p>Organize, manage and track your tasks.</p>
      </header>

      {/* Statistics Cards */}

      <div className="task-stats">
        {[
          ["Total Tasks", tasks.length, Layers, "purple"],
          ["To Do", todoTasks.length, Circle, "gray"],
          [
            "In Progress",
            inProgressTasks.length,
            Clock,
            "blue",
          ],
          [
            "Completed",
            completedTasks.length,
            CircleCheck,
            "green",
          ],
        ].map(([label, count, Icon, color]) => (
          <div className="task-stat" key={label}>
            <div className={`task-stat-icon ${color}`}>
              <Icon size={24} />
            </div>

            <strong>{count}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>

      {/* Progress Tracker */}

      <section className="task-panel">
        <div className="task-progress-heading">
          <h2>Project Progress</h2>
          <strong>{progressPercentage}%</strong>
        </div>

        <div
          className="task-progress-track"
          role="progressbar"
          aria-label="Project progress"
          aria-valuenow={progressPercentage}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            style={{
              width: `${progressPercentage}%`,
            }}
          />
        </div>

        <p>
          {completedTasks.length} of {tasks.length} tasks
          completed
        </p>
      </section>

      {/* Create Task Form */}

      <form
        className="task-panel task-form"
        onSubmit={createTask}
      >
        <h2>Create New Task</h2>

        <label>
          Task Title
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enter task title"
            required
          />
        </label>

        <label>
          Description
          <textarea
            value={description}
            onChange={(e) =>
              setDescription(e.target.value)
            }
            placeholder="Enter task description"
            rows={3}
          />
        </label>

        <div className="task-form-row">
          <label>
            Priority
            <select
              value={priority}
              onChange={(e) =>
                setPriority(e.target.value)
              }
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>

          <label>
            Due Date
            <input
              type="date"
              value={dueDate}
              onChange={(e) =>
                setDueDate(e.target.value)
              }
            />
          </label>
        </div>

        <button
          className="task-primary"
          type="submit"
          disabled={saving || !title.trim()}
        >
          <Plus size={18} />
          {saving ? "Creating..." : "Create Task"}
        </button>
      </form>

      {/* Search and Filters */}

      <div className="task-toolbar">
        <label className="task-search">
          <Search size={19} />

          <input
            aria-label="Search tasks"
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={(e) =>
              setSearchQuery(e.target.value)
            }
          />
        </label>

        <select
          aria-label="Filter priority"
          value={priorityFilter}
          onChange={(e) =>
            setPriorityFilter(e.target.value)
          }
        >
          <option value="all">All Priorities</option>
          <option value="high">High Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="low">Low Priority</option>
        </select>

        <button
          className="task-back"
          onClick={() => {
            setSearchQuery("");
            setPriorityFilter("all");
          }}
        >
          Clear Filters
        </button>
      </div>

      <p className="task-muted">
        Showing {filteredTasks.length} of {tasks.length} tasks
      </p>

      {loading && <p>Loading tasks...</p>}

      {error && (
        <p className="task-error" role="alert">
          {error}
        </p>
      )}

      {/* Kanban Board */}

      {!loading && (
        <div className="kanban-grid">
          {[
            {
              name: "To Do",
              status: "todo",
              items: filteredTodoTasks,
              color: "#64748b",
            },
            {
              name: "In Progress",
              status: "in-progress",
              items: filteredInProgressTasks,
              color: "#2563eb",
            },
            {
              name: "Completed",
              status: "completed",
              items: filteredCompletedTasks,
              color: "#16a34a",
            },
          ].map((column) => (
            <section
              className="kanban-column"
              key={column.status}
              style={{
                borderTopColor: column.color,
              }}
              onDragOver={handleDragOver}
              onDrop={(e) =>
                handleDrop(e, column.status)
              }
            >
              <div className="kanban-heading">
                <span
                  className="kanban-dot"
                  style={{
                    backgroundColor: column.color,
                  }}
                />

                <h2>{column.name}</h2>

                <span className="kanban-count">
                  {column.items.length}
                </span>
              </div>

              {column.items.length === 0 && (
                <p className="kanban-empty">
                  No matching tasks. Drop a task here.
                </p>
              )}

              {/* Individual Task Cards */}

              {column.items.map((task) => (
                <article
                  className="kanban-card"
                  key={task._id}
                  draggable
                  onDragStart={(e) =>
                    handleDragStart(e, task._id)
                  }
                >
                  <div className="kanban-card-top">
                    <span
                      className={`task-priority ${task.priority}`}
                    >
                      {task.priority} priority
                    </span>

                    <GripVertical size={19} />
                  </div>

                  <h3>{task.title}</h3>

                  <p>
                    {task.description ||
                      "No description provided."}
                  </p>

                  <div className="task-date">
                    <CalendarDays size={16} />

                    {task.dueDate
                      ? new Date(
                          task.dueDate
                        ).toLocaleDateString()
                      : "No due date"}
                  </div>

                  <div className="kanban-actions">
                    <select
                      aria-label={`Status of ${task.title}`}
                      value={task.status}
                      onChange={(e) =>
                        updateTask(task._id, {
                          status: e.target.value,
                        })
                      }
                    >
                      <option value="todo">
                        To Do
                      </option>

                      <option value="in-progress">
                        In Progress
                      </option>

                      <option value="completed">
                        Completed
                      </option>
                    </select>

                    <button
                      className="task-edit"
                      title="Edit task"
                      aria-label={`Edit ${task.title}`}
                      onClick={() => editTask(task)}
                    >
                      <Pencil size={17} />
                    </button>

                    <button
                      className="task-delete"
                      title="Delete task"
                      aria-label={`Delete ${task.title}`}
                      onClick={() =>
                        deleteTask(task._id)
                      }
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </article>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

export default ProjectTasks;
