import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  Search,
  RefreshCw,
  FolderPlus,
  FolderOpen,
  Pencil,
  Trash2,
  ClipboardList,
  CircleCheck,
  UserPlus,
  UserMinus,
  UserCheck,
  ArrowLeftRight,
  Clock,
  AlertCircle,
  Users,
} from "lucide-react";

import api from "../services/api";
import socket from "../services/socket";
import Sidebar from "../components/Sidebar";
import "./ActivityLogs.css";

const activityConfig = {
  "project-created": {
    label: "Project Created",
    icon: FolderPlus,
    color: "green",
  },
  "project-updated": {
    label: "Project Updated",
    icon: Pencil,
    color: "blue",
  },
  "project-deleted": {
    label: "Project Deleted",
    icon: Trash2,
    color: "red",
  },
  "task-created": {
    label: "Task Created",
    icon: ClipboardList,
    color: "green",
  },
  "task-updated": {
    label: "Task Updated",
    icon: Pencil,
    color: "blue",
  },
  "task-deleted": {
    label: "Task Deleted",
    icon: Trash2,
    color: "red",
  },
  "task-assigned": {
    label: "Task Assigned",
    icon: UserCheck,
    color: "purple",
  },
  "task-reassigned": {
    label: "Task Reassigned",
    icon: ArrowLeftRight,
    color: "orange",
  },
  "task-status-changed": {
    label: "Task Status Changed",
    icon: Clock,
    color: "orange",
  },
  "task-completed": {
    label: "Task Completed",
    icon: CircleCheck,
    color: "green",
  },
  "member-added": {
    label: "Member Added",
    icon: UserPlus,
    color: "purple",
  },
  "member-removed": {
    label: "Member Removed",
    icon: UserMinus,
    color: "red",
  },
};

const formatDate = (date) => {
  if (!date) return "Unknown date";

  return new Date(date).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const timeAgo = (date) => {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(date)) / 1000));

  if (seconds < 60) return "Just now";

  const minutes = Math.floor(seconds / 60);

  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);

  if (hours < 24) return `${hours} hr ago`;

  const days = Math.floor(hours / 24);

  if (days < 7) {
    return `${days} day${days > 1 ? "s" : ""} ago`;
  }

  return formatDate(date);
};

const ActivityLogs = () => {
  const navigate = useNavigate();

  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  // FETCH ACTIVITY LOGS

  const fetchActivities = async () => {
    try {
      setLoading(true);
      setError("");

      const token = sessionStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      const response = await api.get("/activities", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setActivities(response.data.activities || []);
    } catch (err) {
      if (err.response?.status === 401) {
        sessionStorage.removeItem("token");
        navigate("/login");
        return;
      }

      setError(err.response?.data?.message || "Failed to fetch activity logs.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let refreshTimer;

    fetchActivities();

    const handleActivityUpdate = () => {
      console.log("Real-time activity update received");

      clearTimeout(refreshTimer);

      refreshTimer = setTimeout(() => {
        fetchActivities();
      }, 150);
    };

    socket.on("activities-updated", handleActivityUpdate);

    socket.on("projects-updated", handleActivityUpdate);

    socket.on("project-access-granted", handleActivityUpdate);

    socket.on("project-access-revoked", handleActivityUpdate);

    socket.on("connect", handleActivityUpdate);

    return () => {
      clearTimeout(refreshTimer);

      socket.off("activities-updated", handleActivityUpdate);

      socket.off("projects-updated", handleActivityUpdate);

      socket.off("project-access-granted", handleActivityUpdate);

      socket.off("project-access-revoked", handleActivityUpdate);

      socket.off("connect", handleActivityUpdate);
    };
  }, []);

  // PROJECT FILTER OPTIONS

  const projects = Array.from(
    new Map(
      activities
        .filter((activity) => activity.project?._id)
        .map((activity) => [activity.project._id, activity.project.name]),
    ),
    ([id, name]) => ({ id, name }),
  );

  // ACTIVITY STATISTICS

  const totalActivities = activities.length;

  const completedTasks = activities.filter(
    (activity) => activity.action === "task-completed",
  ).length;

  const projectActivities = activities.filter((activity) =>
    activity.action?.startsWith("project-"),
  ).length;

  const teamActivities = activities.filter((activity) =>
    activity.action?.startsWith("member-"),
  ).length;

  // SEARCH AND FILTER

  const filteredActivities = activities.filter((activity) => {
    const query = searchQuery.trim().toLowerCase();

    const searchableText = [
      activity.description,
      activity.user?.name,
      activity.project?.name,
      activity.task?.title,
      activity.metadata?.taskTitle,
      activity.metadata?.projectName,
      activityConfig[activity.action]?.label,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matchesSearch = searchableText.includes(query);

    const matchesProject =
      projectFilter === "all" || activity.project?._id === projectFilter;

    const matchesType = typeFilter === "all" || activity.action === typeFilter;

    return matchesSearch && matchesProject && matchesType;
  });

  const clearFilters = () => {
    setSearchQuery("");
    setProjectFilter("all");
    setTypeFilter("all");
  };

  // STATISTICS CARDS

  const stats = [
    {
      label: "Total Activities",
      value: totalActivities,
      icon: Activity,
      color: "purple",
    },
    {
      label: "Tasks Completed",
      value: completedTasks,
      icon: CircleCheck,
      color: "green",
    },
    {
      label: "Project Activities",
      value: projectActivities,
      icon: FolderOpen,
      color: "blue",
    },
    {
      label: "Team Activities",
      value: teamActivities,
      icon: Users,
      color: "orange",
    },
  ];

  return (
    <div className="activity-layout">
      <Sidebar />

      <main className="activity-main">
        {/* PAGE HEADER */}

        <div className="activity-header">
          <div>
            <h1>Activity Logs</h1>

            <p>Track everything happening across your projects.</p>
          </div>

          <button
            className="activity-refresh-btn"
            onClick={fetchActivities}
            disabled={loading}
          >
            <RefreshCw size={18} className={loading ? "activity-spin" : ""} />
            Refresh
          </button>
        </div>

        {/* STATISTICS */}

        <div className="activity-stats-grid">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div className="activity-stat-card" key={stat.label}>
                <div className={`activity-stat-icon ${stat.color}`}>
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

        {/* FILTERS */}

        <div className="activity-filter-container">
          <div className="activity-search-box">
            <Search size={19} />

            <input
              type="text"
              placeholder="Search activities..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
          >
            <option value="all">All Projects</option>

            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by activity type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All Activity Types</option>

            {Object.entries(activityConfig).map(([value, config]) => (
              <option key={value} value={value}>
                {config.label}
              </option>
            ))}
          </select>

          <button className="activity-clear-btn" onClick={clearFilters}>
            Clear Filters
          </button>
        </div>

        {/* ACTIVITY TIMELINE */}

        <div className="activity-timeline-container">
          <div className="activity-timeline-header">
            <h2>Recent Activities</h2>

            <span>{filteredActivities.length} activities</span>
          </div>

          {/* LOADING STATE */}

          {loading ? (
            <div className="activity-empty-state">
              <RefreshCw size={38} className="activity-spin" />

              <h3>Loading activities...</h3>
            </div>
          ) : error ? (
            <div className="activity-empty-state">
              <AlertCircle size={40} />

              <h3>Something went wrong</h3>

              <p>{error}</p>

              <button
                className="activity-refresh-btn"
                onClick={fetchActivities}
              >
                Try Again
              </button>
            </div>
          ) : filteredActivities.length === 0 ? (
            <div className="activity-empty-state">
              <Activity size={45} />

              <h3>No activities found</h3>

              <p>Project and task activities will appear here.</p>
            </div>
          ) : (
            <div className="activity-timeline">
              {filteredActivities.map((activity) => {
                const config = activityConfig[activity.action] || {
                  label: "Activity",
                  icon: Activity,
                  color: "blue",
                };

                const Icon = config.icon;

                return (
                  <div className="activity-timeline-item" key={activity._id}>
                    <div className={`activity-timeline-icon ${config.color}`}>
                      <Icon size={21} />
                    </div>

                    <div className="activity-item-content">
                      <div className="activity-item-top">
                        <h3>{config.label}</h3>

                        <span
                          className="activity-time"
                          title={formatDate(activity.createdAt)}
                        >
                          <Clock size={14} />

                          {timeAgo(activity.createdAt)}
                        </span>
                      </div>

                      <p>{activity.description}</p>

                      <div className="activity-item-meta">
                        <span className="activity-user">
                          <span className="activity-avatar">
                            {activity.user?.name?.charAt(0).toUpperCase() ||
                              "?"}
                          </span>

                          {activity.user?.name || "Unknown User"}
                        </span>

                        <span className="activity-project">
                          <FolderOpen size={14} />

                          {activity.project?.name ||
                            activity.metadata?.projectName ||
                            "Project"}
                        </span>

                        {(activity.task?.title ||
                          activity.metadata?.taskTitle) && (
                          <span className="activity-task">
                            <ClipboardList size={14} />

                            {activity.task?.title ||
                              activity.metadata?.taskTitle}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default ActivityLogs;
