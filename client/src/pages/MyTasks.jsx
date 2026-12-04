import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";

import {
  Layers,
  Circle,
  Clock,
  CircleCheck,
  Search,
  CalendarDays,
  FolderOpen,
  ListTodo,
  ArrowUpRight,
} from "lucide-react";

import Sidebar from "../components/Sidebar";
import api from "../services/api";
import socket from "../services/socket";
import "./MyTasks.css";

function MyTasks() {
  const navigate = useNavigate();

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [updatingId, setUpdatingId] = useState(null);

  const [isConnected, setIsConnected] = useState(
    socket.connected
  );

  const refreshTasksRef = useRef(null);

  // FETCH MY TASKS AND HANDLE REAL-TIME UPDATES
  useEffect(() => {
    let active = true;
    let requestVersion = 0;

    const fetchMyTasks = async () => {
      if (!active) return;

      const version = ++requestVersion;

      const token = sessionStorage.getItem("token");

      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      try {
        const response = await api.get(
          "/tasks/my-tasks",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!active || version !== requestVersion) {
          return;
        }

        setTasks(response.data.tasks || []);
        setError("");

      } catch (err) {
        if (!active || version !== requestVersion) {
          return;
        }

        if (err.response?.status === 401) {
          active = false;

          setTasks([]);

          sessionStorage.removeItem("token");

          socket.disconnect();

          navigate("/login", { replace: true });

          return;
        }

        setError(
          err.response?.data?.message ||
            "Failed to fetch assigned tasks"
        );

      } finally {
        if (active && version === requestVersion) {
          setLoading(false);
        }
      }
    };

    // STORE REFRESH FUNCTION
    refreshTasksRef.current = fetchMyTasks;

    // HANDLE SOCKET CONNECTION
    const onConnect = () => {
      if (!active) return;

      setIsConnected(true);

      fetchMyTasks();
    };

    // HANDLE SOCKET DISCONNECTION
    const onDisconnect = () => {
      if (!active) return;

      setIsConnected(false);
    };

    // HANDLE TASK ASSIGNMENT AND TASK UPDATES
    const onMyTasksUpdated = () => {
      if (!active) return;

      console.log("Real-time My Tasks update received");

      fetchMyTasks();
    };

    // HANDLE PROJECT MEMBERSHIP CHANGES
    const onProjectsUpdated = () => {
      if (!active) return;

      fetchMyTasks();
    };

    // HANDLE PROJECT ACCESS REVOCATION
    const onAccessRevoked = (event) => {
      if (!active) return;

      const revokedProjectId = String(
        event?.projectId || ""
      );

      // IMMEDIATELY REMOVE INACCESSIBLE TASKS
      setTasks((previousTasks) =>
        previousTasks.filter(
          (task) =>
            String(
              task.project?._id || task.project
            ) !== revokedProjectId
        )
      );

      fetchMyTasks();
    };

    // REGISTER SOCKET LISTENERS
    socket.on("connect", onConnect);

    socket.on("disconnect", onDisconnect);

    socket.on(
      "my-tasks-updated",
      onMyTasksUpdated
    );

    socket.on(
      "projects-updated",
      onProjectsUpdated
    );

    socket.on(
      "project-access-granted",
      onProjectsUpdated
    );

    socket.on(
      "project-access-revoked",
      onAccessRevoked
    );

    // CHECK CURRENT CONNECTION
    setIsConnected(socket.connected);

    // INITIAL DATA FETCH
    fetchMyTasks();

    // CLEANUP SOCKET LISTENERS
    return () => {
      active = false;

      refreshTasksRef.current = null;

      socket.off("connect", onConnect);

      socket.off("disconnect", onDisconnect);

      socket.off(
        "my-tasks-updated",
        onMyTasksUpdated
      );

      socket.off(
        "projects-updated",
        onProjectsUpdated
      );

      socket.off(
        "project-access-granted",
        onProjectsUpdated
      );

      socket.off(
        "project-access-revoked",
        onAccessRevoked
      );
    };
  }, [navigate]);

  // UPDATE TASK STATUS
  const updateStatus = async (taskId, status) => {
    if (updatingId) return;

    setUpdatingId(taskId);
    setError("");
    setSuccess("");

    try {
      const token = sessionStorage.getItem("token");

      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      await api.put(
        `/tasks/${taskId}`,
        { status },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      // FETCH LATEST DATA FROM SERVER
      await refreshTasksRef.current?.();

      setSuccess("Task status updated successfully");

    } catch (err) {
      if (err.response?.status === 401) {
        sessionStorage.removeItem("token");

        socket.disconnect();

        navigate("/login", { replace: true });

        return;
      }

      // REFRESH IF TASK ACCESS HAS CHANGED
      if (
        err.response?.status === 403 ||
        err.response?.status === 404
      ) {
        await refreshTasksRef.current?.();
      }

      setError(
        err.response?.data?.message ||
          "Failed to update task status"
      );

    } finally {
      setUpdatingId(null);
    }
  };

  // TASK STATISTICS
  const totalTasks = tasks.length;

  const todoTasks = tasks.filter(
    (task) => task.status === "todo"
  ).length;

  const inProgressTasks = tasks.filter(
    (task) => task.status === "in-progress"
  ).length;

  const completedTasks = tasks.filter(
    (task) => task.status === "completed"
  ).length;

  // CALCULATE PROGRESS
  const progress =
    totalTasks === 0
      ? 0
      : Math.round(
          (completedTasks / totalTasks) * 100
        );

  // SEARCH AND FILTER TASKS
  const filteredTasks = tasks.filter((task) => {
    const query = searchQuery.trim().toLowerCase();

    const matchesSearch =
      task.title.toLowerCase().includes(query) ||
      (task.description || "")
        .toLowerCase()
        .includes(query) ||
      (task.project?.name || "")
        .toLowerCase()
        .includes(query);

    const matchesStatus =
      statusFilter === "all" ||
      task.status === statusFilter;

    const matchesPriority =
      priorityFilter === "all" ||
      task.priority === priorityFilter;

    return (
      matchesSearch &&
      matchesStatus &&
      matchesPriority
    );
  });

  // STATISTICS CARDS
  const stats = [
    {
      label: "Total Tasks",
      value: totalTasks,
      icon: Layers,
      color: "purple",
    },
    {
      label: "To Do",
      value: todoTasks,
      icon: Circle,
      color: "gray",
    },
    {
      label: "In Progress",
      value: inProgressTasks,
      icon: Clock,
      color: "blue",
    },
    {
      label: "Completed",
      value: completedTasks,
      icon: CircleCheck,
      color: "green",
    },
  ];

  return (
    <div className="mytasks-layout">
      <Sidebar />

      <main className="mytasks-content">

        {/* PAGE HEADER */}

        <header className="mytasks-header">
          <div>
            <h1>My Tasks</h1>

            <p>
              View and manage all tasks assigned to you.
            </p>

            {/* LIVE CONNECTION INDICATOR */}

            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "7px",
                marginTop: "10px",
                padding: "6px 12px",
                borderRadius: "20px",
                fontSize: "12px",
                fontWeight: "600",
                backgroundColor: isConnected
                  ? "#dcfce7"
                  : "#fef3c7",
                color: isConnected
                  ? "#15803d"
                  : "#92400e",
              }}
            >
              <span
                style={{
                  width: "8px",
                  height: "8px",
                  borderRadius: "50%",
                  backgroundColor: isConnected
                    ? "#22c55e"
                    : "#f59e0b",
                }}
              />

              {isConnected
                ? "Live Updates Active"
                : "Live Updates Disconnected"}
            </div>
          </div>

          <div className="mytasks-header-icon">
            <ListTodo size={30} />
          </div>
        </header>

        {/* ERROR MESSAGE */}

        {error && (
          <div
            className="mytasks-error"
            role="alert"
          >
            {error}
          </div>
        )}

        {/* SUCCESS MESSAGE */}

        {success && (
          <div
            className="mytasks-success"
            role="status"
          >
            {success}
          </div>
        )}

        {loading ? (
          <p>Loading your tasks...</p>
        ) : (
          <>

            {/* STATISTICS */}

            <section className="mytasks-stats">
              {stats.map((stat) => {
                const Icon = stat.icon;

                return (
                  <div
                    className="mytasks-stat-card"
                    key={stat.label}
                  >
                    <div
                      className={`mytasks-stat-icon ${stat.color}`}
                    >
                      <Icon size={24} />
                    </div>

                    <h2>{stat.value}</h2>

                    <p>{stat.label}</p>
                  </div>
                );
              })}
            </section>

            {/* PROGRESS TRACKER */}

            <section className="mytasks-progress">
              <div className="mytasks-progress-heading">
                <h2>My Task Progress</h2>

                <strong>{progress}%</strong>
              </div>

              <div
                className="mytasks-progress-track"
                role="progressbar"
                aria-label="My task progress"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  style={{
                    width: `${progress}%`,
                  }}
                />
              </div>

              <p>
                {completedTasks} of {totalTasks} tasks
                completed
              </p>
            </section>

            {/* SEARCH AND FILTERS */}

            <section className="mytasks-toolbar">

              <div className="mytasks-search">
                <Search size={20} />

                <input
                  type="text"
                  aria-label="Search tasks"
                  placeholder="Search tasks or projects..."
                  value={searchQuery}
                  onChange={(e) =>
                    setSearchQuery(e.target.value)
                  }
                />
              </div>

              {/* STATUS FILTER */}

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value)
                }
              >
                <option value="all">
                  All Status
                </option>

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

              {/* PRIORITY FILTER */}

              <select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) =>
                  setPriorityFilter(e.target.value)
                }
              >
                <option value="all">
                  All Priorities
                </option>

                <option value="high">
                  High
                </option>

                <option value="medium">
                  Medium
                </option>

                <option value="low">
                  Low
                </option>
              </select>

              {/* CLEAR FILTERS */}

              <button
                className="mytasks-clear-btn"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("all");
                  setPriorityFilter("all");
                }}
              >
                Clear Filters
              </button>
            </section>

            {/* TASK LIST HEADING */}

            <div className="mytasks-list-heading">
              <h2>Assigned Tasks</h2>

              <span>
                Showing {filteredTasks.length} of{" "}
                {totalTasks} tasks
              </span>
            </div>

            {/* EMPTY STATE */}

            {filteredTasks.length === 0 ? (
              <div className="mytasks-empty">
                <ListTodo size={48} />

                <h3>
                  {totalTasks === 0
                    ? "No assigned tasks"
                    : "No matching tasks"}
                </h3>

                <p>
                  {totalTasks === 0
                    ? "Tasks assigned to you will appear here."
                    : "Try changing your search or filters."}
                </p>
              </div>
            ) : (

              /* TASK CARDS */

              <section className="mytasks-grid">
                {filteredTasks.map((task) => (
                  <article
                    className="mytasks-card"
                    key={task._id}
                  >

                    {/* PRIORITY AND STATUS */}

                    <div className="mytasks-card-top">
                      <span
                        className={`mytasks-priority ${task.priority}`}
                      >
                        {task.priority} priority
                      </span>

                      <span
                        className={`mytasks-status ${task.status}`}
                      >
                        {task.status === "todo"
                          ? "To Do"
                          : task.status === "in-progress"
                          ? "In Progress"
                          : "Completed"}
                      </span>
                    </div>

                    {/* TASK TITLE */}

                    <h3>{task.title}</h3>

                    {/* DESCRIPTION */}

                    <p className="mytasks-description">
                      {task.description ||
                        "No description provided."}
                    </p>

                    {/* PROJECT NAME */}

                    <div className="mytasks-project">
                      <FolderOpen size={18} />

                      <span>
                        {task.project?.name ||
                          "Unknown Project"}
                      </span>
                    </div>

                    {/* DUE DATE */}

                    <div className="mytasks-date">
                      <CalendarDays size={17} />

                      <span>
                        {task.dueDate
                          ? new Date(
                              task.dueDate
                            ).toLocaleDateString("en-IN")
                          : "No due date"}
                      </span>
                    </div>

                    {/* TASK CREATOR */}

                    <div className="mytasks-assigned-by">
                      Created by:{" "}

                      <strong>
                        {task.createdBy?.name ||
                          "Project Owner"}
                      </strong>
                    </div>

                    {/* TASK ACTIONS */}

                    <div className="mytasks-actions">

                      {/* UPDATE STATUS */}

                      <select
                        aria-label={`Status of ${task.title}`}
                        value={task.status}
                        disabled={Boolean(updatingId)}
                        onChange={(e) =>
                          updateStatus(
                            task._id,
                            e.target.value
                          )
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

                      {/* VIEW PROJECT */}

                      <button
                        className="mytasks-project-btn"
                        disabled={!task.project?._id}
                        onClick={() =>
                          navigate(
                            `/projects/${task.project._id}/tasks`
                          )
                        }
                      >
                        View Project

                        <ArrowUpRight size={17} />
                      </button>
                    </div>
                  </article>
                ))}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default MyTasks;