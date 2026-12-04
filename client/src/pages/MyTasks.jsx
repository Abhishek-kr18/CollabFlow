import { useEffect, useState } from "react";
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

  // FETCH MY ASSIGNED TASKS
  useEffect(() => {
    let active = true;

    const fetchMyTasks = async () => {
      const token = sessionStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      try {
        const response = await api.get("/tasks/my-tasks", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (active) {
          setTasks(response.data.tasks || []);
        }
      } catch (err) {
        if (!active) return;

        if (err.response?.status === 401) {
          sessionStorage.removeItem("token");
          navigate("/login");
          return;
        }

        setError(
          err.response?.data?.message ||
            "Failed to fetch assigned tasks"
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchMyTasks();

    return () => {
      active = false;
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

      await api.put(
        `/tasks/${taskId}`,
        { status },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setTasks((prev) =>
        prev.map((task) =>
          task._id === taskId
            ? { ...task, status }
            : task
        )
      );

      setSuccess("Task status updated successfully");
    } catch (err) {
      if (err.response?.status === 401) {
        sessionStorage.removeItem("token");
        navigate("/login");
        return;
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

  const progress =
    totalTasks === 0
      ? 0
      : Math.round((completedTasks / totalTasks) * 100);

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
          </div>

          <div className="mytasks-header-icon">
            <ListTodo size={30} />
          </div>
        </header>

        {/* MESSAGES */}

        {error && (
          <div className="mytasks-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="mytasks-success" role="status">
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
                  style={{ width: `${progress}%` }}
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

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value)
                }
              >
                <option value="all">All Status</option>
                <option value="todo">To Do</option>
                <option value="in-progress">
                  In Progress
                </option>
                <option value="completed">
                  Completed
                </option>
              </select>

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
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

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

            {/* TASK LIST */}

            <div className="mytasks-list-heading">
              <h2>Assigned Tasks</h2>

              <span>
                Showing {filteredTasks.length} of{" "}
                {totalTasks} tasks
              </span>
            </div>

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
              <section className="mytasks-grid">
                {filteredTasks.map((task) => (
                  <article
                    className="mytasks-card"
                    key={task._id}
                  >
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

                    <h3>{task.title}</h3>

                    <p className="mytasks-description">
                      {task.description ||
                        "No description provided."}
                    </p>

                    <div className="mytasks-project">
                      <FolderOpen size={18} />

                      <span>
                        {task.project?.name ||
                          "Unknown Project"}
                      </span>
                    </div>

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

                    <div className="mytasks-assigned-by">
                      Assigned by:{" "}
                      <strong>
                        {task.createdBy?.name ||
                          "Project Owner"}
                      </strong>
                    </div>

                    <div className="mytasks-actions">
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