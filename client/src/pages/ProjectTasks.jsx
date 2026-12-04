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
import socket from "../services/socket";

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

  // GET USER ID
  const getId = (value) => {
    if (!value) return "";
    return String(value._id || value.id || value);
  };

  // CHECK PROJECT OWNERSHIP
  const currentUserId = getId(user);

  const isOwner = Boolean(
    currentUserId &&
    owner &&
    currentUserId === getId(owner)
  );

  // CHECK TASK UPDATE PERMISSION
  const canUpdateStatus = (task) => {
    return (
      isOwner ||
      Boolean(
        currentUserId &&
        currentUserId === getId(task.assignedTo)
      )
    );
  };

  // PREPARE ASSIGNMENT OPTIONS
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

  // FETCH DATA AND HANDLE REAL-TIME UPDATES
  useEffect(() => {
    let active = true;
    let requestVersion = 0;

    const token = sessionStorage.getItem("token");

    if (!token) {
      navigate("/login", { replace: true });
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

    // HANDLE PROJECT ACCESS REVOCATION
    const revokeAccess = () => {
      if (!active) return;

      active = false;

      setTasks([]);
      setOwner(null);
      setMembers([]);

      navigate("/dashboard", { replace: true });
    };

    // FETCH LATEST PROJECT DATA
    const fetchData = async () => {
      if (!active) return;

      const version = ++requestVersion;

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

        if (!active || version !== requestVersion) {
          return;
        }

        setTasks(tasksResponse.data.tasks || []);
        setUser(profileResponse.data.user);
        setOwner(membersResponse.data.owner);
        setMembers(membersResponse.data.members || []);

      } catch (err) {
        if (!active || version !== requestVersion) {
          return;
        }

        const status = err.response?.status;

        if (status === 401) {
          active = false;

          sessionStorage.removeItem("token");

          socket.disconnect();

          navigate("/login", { replace: true });

          return;
        }

        if (status === 403 || status === 404) {
          revokeAccess();
          return;
        }

        setError(
          err.response?.data?.message ||
            "Failed to fetch project details"
        );

      } finally {
        if (active && version === requestVersion) {
          setLoading(false);
        }
      }
    };

    // JOIN PROJECT SOCKET ROOM
    const joinProject = () => {
      if (!active || !socket.connected) return;

      socket.timeout(5000).emit(
        "join-project",
        projectId,
        (err, response) => {
          if (!active) return;

          if (err || !response?.success) {
            setError(
              "Live updates unavailable. Rechecking project access..."
            );
          }

          // REFRESH AFTER JOINING PROJECT ROOM
          fetchData();
        }
      );
    };

    // HANDLE REAL-TIME TASK UPDATES
    const onTasksUpdated = (event) => {
      if (
        String(event?.projectId) ===
        String(projectId)
      ) {
        fetchData();
      }
    };

    // HANDLE PROJECT ACCESS REVOCATION
    const onAccessRevoked = (event) => {
      if (
        String(event?.projectId) ===
        String(projectId)
      ) {
        revokeAccess();
      }
    };

    // REGISTER SOCKET LISTENERS
    socket.on("connect", joinProject);

    socket.on(
      "tasks-updated",
      onTasksUpdated
    );

    socket.on(
      "projects-updated",
      fetchData
    );

    socket.on(
      "project-access-revoked",
      onAccessRevoked
    );

    // INITIAL DATA FETCH
    fetchData();

    // JOIN ROOM IF ALREADY CONNECTED
    if (socket.connected) {
      joinProject();
    }

    // CLEANUP SOCKET LISTENERS
    return () => {
      active = false;

      socket.off("connect", joinProject);

      socket.off(
        "tasks-updated",
        onTasksUpdated
      );

      socket.off(
        "projects-updated",
        fetchData
      );

      socket.off(
        "project-access-revoked",
        onAccessRevoked
      );

      // LEAVE PROJECT ROOM
      if (socket.connected) {
        socket.emit("leave-project", projectId);
      }
    };
  }, [projectId, navigate]);

  // RESET TASK FORM
  const resetForm = () => {
    setTitle("");
    setDescription("");
    setPriority("medium");
    setDueDate("");
    setAssignedTo("");
    setEditingId(null);
  };

  // CREATE OR EDIT TASK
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

        // PREVENT DUPLICATE TASKS
        setTasks((prev) => [
          response.data.task,
          ...prev.filter(
            (task) =>
              task._id !== response.data.task._id
          ),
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

  // UPDATE TASK STATUS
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

  // DELETE TASK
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

  // EDIT TASK USING EXISTING FORM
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

  // DRAG AND DROP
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

  // SEARCH AND PRIORITY FILTERING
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

  // TASK STATISTICS
  const todoTasks = tasks.filter(
    (task) => task.status === "todo"
  );

  const inProgressTasks = tasks.filter(
    (task) => task.status === "in-progress"
  );

  const completedTasks = tasks.filter(
    (task) => task.status === "completed"
  );

  // PROJECT PROGRESS
  const progressPercentage =
    tasks.length === 0
      ? 0
      : Math.round(
          (completedTasks.length / tasks.length) *
            100
        );

  return (
    <div className="task-page">

      {/* BACK BUTTON */}

      <button
        className="task-back"
        onClick={() => navigate("/dashboard")}
      >
        <ArrowLeft size={18} />
        Back to Dashboard
      </button>

      {/* PAGE HEADER */}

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

      {/* ERROR MESSAGE */}

      {error && (
        <p className="task-error" role="alert">
          {error}
        </p>
      )}

      {/* SUCCESS MESSAGE */}

      {success && (
        <p className="task-success" role="status">
          {success}
        </p>
      )}

      {/* STATISTICS CARDS */}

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

      {/* PROGRESS TRACKER */}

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

      {/* CREATE AND EDIT TASK FORM - OWNER ONLY */}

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

          {/* TASK TITLE */}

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

          {/* TASK DESCRIPTION */}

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

            {/* PRIORITY */}

            <label>
              Priority

              <select
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value)
                }
              >
                <option value="low">
                  Low
                </option>

                <option value="medium">
                  Medium
                </option>

                <option value="high">
                  High
                </option>
              </select>
            </label>

            {/* DUE DATE */}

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

          {/* ASSIGN TO DROPDOWN */}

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

          {/* FORM BUTTONS */}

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

      {/* TEAM MEMBER INFORMATION */}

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

      {/* SEARCH AND FILTERS */}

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

      {/* FILTERED TASK COUNT */}

      <p className="task-muted">
        Showing {filteredTasks.length} of{" "}
        {tasks.length} tasks
      </p>

      {loading && <p>Loading tasks...</p>}

      {/* KANBAN BOARD */}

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

              {/* COLUMN HEADING */}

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

              {/* EMPTY COLUMN */}

              {column.items.length === 0 && (
                <p className="kanban-empty">
                  No matching tasks.
                </p>
              )}

              {/* INDIVIDUAL TASK CARDS */}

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

                  {/* TASK PRIORITY */}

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

                  {/* TASK TITLE AND DESCRIPTION */}

                  <h3>{task.title}</h3>

                  <p>
                    {task.description ||
                      "No description provided."}
                  </p>

                  {/* ASSIGNED MEMBER */}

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

                  {/* DUE DATE */}

                  <div className="task-date">
                    <CalendarDays size={16} />

                    {task.dueDate
                      ? new Date(
                          task.dueDate
                        ).toLocaleDateString()
                      : "No due date"}
                  </div>

                  {/* TASK ACTIONS */}

                  <div className="kanban-actions">

                    {/* STATUS DROPDOWN */}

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

                    {/* OWNER ONLY EDIT BUTTON */}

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

                    {/* OWNER ONLY DELETE BUTTON */}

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