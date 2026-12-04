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
  User,
} from "lucide-react";

import "./ProjectTasks.css";
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../services/api";

function ProjectTasks() {
  const { projectId } = useParams();
  const navigate = useNavigate();

  const [tasks, setTasks] = useState([]);
  const [user, setUser] = useState(null);
  const [owner, setOwner] = useState(null);
  const [members, setMembers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("medium");
  const [dueDate, setDueDate] = useState("");
  const [assignedTo, setAssignedTo] = useState("");

  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");

  // Get user ID
  const getId = (value) => {
    if (!value) return "";
    return String(value._id || value.id || value);
  };

  // Check project ownership
  const currentUserId = getId(user);

  const isOwner = Boolean(
    currentUserId &&
    owner &&
    currentUserId === getId(owner)
  );

  // Check whether user can update task status
  const canUpdateStatus = (task) => {
    return (
      isOwner ||
      Boolean(
        currentUserId &&
        currentUserId === getId(task.assignedTo)
      )
    );
  };

  // Prepare assignment options
  const assignmentOptions = [
    owner,
    ...members.map((member) => member.user || member),
  ]
    .filter((member) => member && getId(member))
    .filter(
      (member, index, array) =>
        array.findIndex(
          (item) => getId(item) === getId(member)
        ) === index
    );

  // Fetch tasks, profile and project members
  useEffect(() => {
    let active = true;

    const fetchData = async () => {
      const token = sessionStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      setLoading(true);
      setError("");
      setSuccess("");
      setTasks([]);
      setOwner(null);
      setMembers([]);
      setUser(null);
      setEditingId(null);
      setAssignedTo("");
      setTitle("");
      setDescription("");
      setPriority("medium");
      setDueDate("");

      try {
        const config = {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        };

        const [
          tasksResponse,
          profileResponse,
          membersResponse,
        ] = await Promise.all([
          api.get(
            `/tasks/project/${projectId}`,
            config
          ),
          api.get("/auth/profile", config),
          api.get(
            `/projects/${projectId}/members`,
            config
          ),
        ]);

        if (!active) return;

        setTasks(tasksResponse.data.tasks || []);
        setUser(profileResponse.data.user);
        setOwner(membersResponse.data.owner);
        setMembers(membersResponse.data.members || []);
      } catch (err) {
        if (!active) return;

        if (err.response?.status === 401) {
          sessionStorage.removeItem("token");
          navigate("/login");
          return;
        }

        setError(
          err.response?.data?.message ||
            "Failed to fetch project details"
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      active = false;
    };
  }, [projectId, navigate]);

  // Reset task form
  const resetForm = () => {
    setTitle("");
    setDescription("");
    setPriority("medium");
    setDueDate("");
    setAssignedTo("");
    setEditingId(null);
  };

  // Create or edit task
  const saveTask = async (e) => {
    e.preventDefault();

    if (!isOwner || saving || updatingId) return;

    if (!title.trim()) {
      setError("Task title is required");
      return;
    }

    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const token = sessionStorage.getItem("token");

      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      };

      const taskData = {
        title: title.trim(),
        description,
        priority,
        dueDate: dueDate || null,
        assignedTo: assignedTo || null,
      };

      if (editingId) {
        const response = await api.put(
          `/tasks/${editingId}`,
          taskData,
          config
        );

        setTasks((prev) =>
          prev.map((task) =>
            task._id === editingId
              ? response.data.task
              : task
          )
        );

        setSuccess("Task updated successfully");
      } else {
        const response = await api.post(
          `/tasks/project/${projectId}`,
          taskData,
          config
        );

        setTasks((prev) => [
          response.data.task,
          ...prev,
        ]);

        setSuccess("Task created successfully");
      }

      resetForm();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to save task"
      );
    } finally {
      setSaving(false);
    }
  };

  // Update task status
  const updateTask = async (taskId, updates) => {
    const task = tasks.find(
      (item) => item._id === taskId
    );

    if (
      !task ||
      !canUpdateStatus(task) ||
      saving ||
      updatingId
    ) {
      return;
    }

    setError("");
    setSuccess("");
    setUpdatingId(taskId);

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

      setSuccess("Task status updated successfully");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to update task"
      );
    } finally {
      setUpdatingId(null);
    }
  };

  // Delete task
  const deleteTask = async (taskId) => {
    if (!isOwner || saving || updatingId) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this task?"
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setUpdatingId(taskId);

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

      if (editingId === taskId) {
        resetForm();
      }

      setSuccess("Task deleted successfully");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to delete task"
      );
    } finally {
      setUpdatingId(null);
    }
  };

  // Edit task using existing form
  const editTask = (task) => {
    if (!isOwner || saving || updatingId) return;

    setEditingId(task._id);
    setTitle(task.title);
    setDescription(task.description || "");
    setPriority(task.priority || "medium");

    setDueDate(
      task.dueDate
        ? task.dueDate.slice(0, 10)
        : ""
    );

    setAssignedTo(getId(task.assignedTo));

    setError("");
    setSuccess("");

    document
      .getElementById("task-form")
      ?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
  };

  // Drag and drop
  const handleDragStart = (e, task) => {
    if (
      !canUpdateStatus(task) ||
      saving ||
      updatingId
    ) {
      e.preventDefault();
      return;
    }

    e.dataTransfer.setData(
      "text/plain",
      task._id
    );

    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e, newStatus) => {
    e.preventDefault();

    const taskId =
      e.dataTransfer.getData("text/plain");

    const task = tasks.find(
      (task) => task._id === taskId
    );

    if (
      task &&
      canUpdateStatus(task) &&
      task.status !== newStatus
    ) {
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
        .includes(query) ||
      (task.assignedTo?.name || "")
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

  const filteredInProgressTasks =
    filteredTasks.filter(
      (task) => task.status === "in-progress"
    );

  const filteredCompletedTasks =
    filteredTasks.filter(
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
          (completedTasks.length / tasks.length) *
            100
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

        <p>
          Organize, manage and track your tasks.
        </p>

        {!loading && user && owner && (
          <span
            className={`task-role-badge ${
              isOwner
                ? "task-owner-role"
                : "task-member-role"
            }`}
          >
            <User size={15} />
            {isOwner
              ? "Project Owner"
              : "Team Member"}
          </span>
        )}
      </header>

      {/* Messages */}

      {error && (
        <p className="task-error" role="alert">
          {error}
        </p>
      )}

      {success && (
        <p className="task-success" role="status">
          {success}
        </p>
      )}

      {/* Statistics Cards */}

      <div className="task-stats">
        {[
          [
            "Total Tasks",
            tasks.length,
            Layers,
            "purple",
          ],
          [
            "To Do",
            todoTasks.length,
            Circle,
            "gray",
          ],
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
            <div
              className={`task-stat-icon ${color}`}
            >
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

          <strong>
            {progressPercentage}%
          </strong>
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
          {completedTasks.length} of {tasks.length}{" "}
          tasks completed
        </p>
      </section>

      {/* Create and Edit Task Form - Owner Only */}

      {!loading && isOwner && (
        <form
          id="task-form"
          className="task-panel task-form"
          onSubmit={saveTask}
        >
          <h2>
            {editingId
              ? "Edit Task"
              : "Create New Task"}
          </h2>

          <label>
            Task Title

            <input
              type="text"
              value={title}
              onChange={(e) =>
                setTitle(e.target.value)
              }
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

                <option value="medium">
                  Medium
                </option>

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

          {/* New Assign To Dropdown */}

          <label>
            Assign To

            <select
              value={assignedTo}
              onChange={(e) =>
                setAssignedTo(e.target.value)
              }
            >
              <option value="">
                Unassigned
              </option>

              {assignmentOptions.map((member) => (
                <option
                  key={getId(member)}
                  value={getId(member)}
                >
                  {member.name ||
                    member.email ||
                    "Team Member"}

                  {getId(member) === getId(owner)
                    ? " (Owner)"
                    : ""}
                </option>
              ))}
            </select>
          </label>

          <div className="task-form-buttons">
            {editingId && (
              <button
                type="button"
                className="task-back"
                onClick={resetForm}
                disabled={saving}
              >
                Cancel
              </button>
            )}

            <button
              className="task-primary"
              type="submit"
              disabled={
                saving ||
                Boolean(updatingId) ||
                !title.trim()
              }
            >
              {editingId ? (
                <Pencil size={18} />
              ) : (
                <Plus size={18} />
              )}

              {saving
                ? "Saving..."
                : editingId
                ? "Update Task"
                : "Create Task"}
            </button>
          </div>
        </form>
      )}

      {/* Team Member Information */}

      {!loading && user && owner && !isOwner && (
        <section className="task-panel member-info">
          <User size={22} />

          <div>
            <h3>Team Member Access</h3>

            <p>
              You can view all project tasks and
              update the status of tasks assigned
              to you.
            </p>
          </div>
        </section>
      )}

      {/* Search and Filters */}

      <div className="task-toolbar">
        <label className="task-search">
          <Search size={19} />

          <input
            aria-label="Search tasks"
            placeholder="Search tasks or members..."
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
          <option value="all">
            All Priorities
          </option>

          <option value="high">
            High Priority
          </option>

          <option value="medium">
            Medium Priority
          </option>

          <option value="low">
            Low Priority
          </option>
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
        Showing {filteredTasks.length} of{" "}
        {tasks.length} tasks
      </p>

      {loading && <p>Loading tasks...</p>}

      {/* Kanban Board */}

      {!loading && user && owner && (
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
                  No matching tasks.
                </p>
              )}

              {/* Individual Task Cards */}

              {column.items.map((task) => (
                <article
                  className="kanban-card"
                  key={task._id}
                  draggable={
                    canUpdateStatus(task) &&
                    !saving &&
                    !updatingId
                  }
                  onDragStart={(e) =>
                    handleDragStart(e, task)
                  }
                >
                  <div className="kanban-card-top">
                    <span
                      className={`task-priority ${task.priority}`}
                    >
                      {task.priority} priority
                    </span>

                    {canUpdateStatus(task) && (
                      <GripVertical size={19} />
                    )}
                  </div>

                  <h3>{task.title}</h3>

                  <p>
                    {task.description ||
                      "No description provided."}
                  </p>

                  {/* Assigned Member */}

                  <div className="task-assignee">
                    <User size={17} />

                    <span>
                      Assigned to:{" "}

                      <strong>
                        {task.assignedTo?.name ||
                          task.assignedTo?.email ||
                          (task.assignedTo
                            ? "Assigned member"
                            : "Unassigned")}
                      </strong>
                    </span>
                  </div>

                  {/* Due Date */}

                  <div className="task-date">
                    <CalendarDays size={16} />

                    {task.dueDate
                      ? new Date(
                          task.dueDate
                        ).toLocaleDateString()
                      : "No due date"}
                  </div>

                  {/* Task Actions */}

                  <div className="kanban-actions">
                    <select
                      aria-label={`Status of ${task.title}`}
                      value={task.status}
                      disabled={
                        !canUpdateStatus(task) ||
                        saving ||
                        Boolean(updatingId)
                      }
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

                    {/* Owner Only Edit Button */}

                    {isOwner && (
                      <button
                        className="task-edit"
                        title="Edit or reassign task"
                        aria-label={`Edit ${task.title}`}
                        disabled={
                          saving ||
                          Boolean(updatingId)
                        }
                        onClick={() =>
                          editTask(task)
                        }
                      >
                        <Pencil size={17} />
                      </button>
                    )}

                    {/* Owner Only Delete Button */}

                    {isOwner && (
                      <button
                        className="task-delete"
                        title="Delete task"
                        aria-label={`Delete ${task.title}`}
                        disabled={
                          saving ||
                          Boolean(updatingId)
                        }
                        onClick={() =>
                          deleteTask(task._id)
                        }
                      >
                        <Trash2 size={17} />
                      </button>
                    )}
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