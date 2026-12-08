import { useEffect, useRef, useState } from "react";

import {
  Bell,
  BellOff,
  CheckCheck,
  UserPlus,
  UserMinus,
  ClipboardList,
  CircleCheck,
  Pencil,
  Trash2,
  RefreshCw,
  ArrowLeftRight,
} from "lucide-react";

import api from "../services/api";
import socket from "../services/socket";
import "./NotificationBell.css";
import "./NotificationBell.css";

const NotificationBell = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState(false);

  const dropdownRef = useRef(null);
  const requestId = useRef(0);

  // AUTHORIZATION HEADERS
  const getAuthHeaders = () => ({
    Authorization: `Bearer ${sessionStorage.getItem("token")}`,
  });

  // FETCH NOTIFICATIONS
  const fetchNotifications = async () => {
    const currentRequest = ++requestId.current;

    try {
      const token = sessionStorage.getItem("token");

      if (!token) {
        setNotifications([]);
        setUnreadCount(0);
        setLoading(false);
        return;
      }

      setError("");

      const response = await api.get("/notifications", {
        headers: getAuthHeaders(),
      });

      if (currentRequest !== requestId.current) return;

      setNotifications(response.data.notifications || []);
      setUnreadCount(response.data.unreadCount || 0);
    } catch (error) {
      if (currentRequest !== requestId.current) return;

      console.error("Notification error:", error);

      if (error.response?.status === 401) {
        setNotifications([]);
        setUnreadCount(0);
      }

      setError(error.response?.data?.message || "Unable to load notifications");
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  };

  // FETCH ON COMPONENT LOAD
  // FETCH NOTIFICATIONS AND ENABLE REAL-TIME UPDATES
  useEffect(() => {
    fetchNotifications();

    const handleNewNotification = () => {
      fetchNotifications();
    };

    const handleNotificationUpdate = () => {
      fetchNotifications();
    };

    const handleReconnect = () => {
      fetchNotifications();
    };

    // Listen for new notifications
    socket.on("notification-created", handleNewNotification);

    // Listen for read status updates
    socket.on("notifications-updated", handleNotificationUpdate);

    // Refresh notifications after reconnection
    socket.on("connect", handleReconnect);

    // Cleanup event listeners
    return () => {
      requestId.current += 1;

      socket.off("notification-created", handleNewNotification);

      socket.off("notifications-updated", handleNotificationUpdate);

      socket.off("connect", handleReconnect);
    };
  }, []);

  // CLOSE DROPDOWN WHEN CLICKING OUTSIDE
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);

      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // TOGGLE DROPDOWN
  const toggleDropdown = () => {
    if (!isOpen) {
      fetchNotifications();
    }

    setIsOpen(!isOpen);
  };

  // MARK SINGLE NOTIFICATION AS READ
  const markAsRead = async (notificationId) => {
    if (updating) return;

    try {
      setUpdating(true);
      setError("");

      await api.put(
        `/notifications/${notificationId}/read`,
        {},
        {
          headers: getAuthHeaders(),
        },
      );

      await fetchNotifications();
    } catch (error) {
      setError(
        error.response?.data?.message || "Unable to update notification",
      );
    } finally {
      setUpdating(false);
    }
  };

  // MARK ALL NOTIFICATIONS AS READ
  const markAllAsRead = async () => {
    if (updating || unreadCount === 0) return;

    try {
      setUpdating(true);
      setError("");

      await api.put(
        "/notifications/read-all",
        {},
        {
          headers: getAuthHeaders(),
        },
      );

      await fetchNotifications();
    } catch (error) {
      setError(
        error.response?.data?.message || "Unable to mark notifications as read",
      );
    } finally {
      setUpdating(false);
    }
  };

  // NOTIFICATION ICONS
  const getNotificationIcon = (type) => {
    switch (type) {
      case "task-assigned":
        return <ClipboardList size={20} />;

      case "task-reassigned":
        return <ArrowLeftRight size={20} />;

      case "task-completed":
        return <CircleCheck size={20} />;

      case "task-updated":
        return <Pencil size={20} />;

      case "task-deleted":
        return <Trash2 size={20} />;

      case "project-invitation":
        return <UserPlus size={20} />;

      case "project-removed":
        return <UserMinus size={20} />;

      default:
        return <Bell size={20} />;
    }
  };

  // FORMAT NOTIFICATION TIME
  const formatTime = (date) => {
    const timestamp = new Date(date).getTime();

    if (!Number.isFinite(timestamp)) return "";

    const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));

    if (seconds < 60) {
      return "Just now";
    }

    const minutes = Math.floor(seconds / 60);

    if (minutes < 60) {
      return `${minutes} min ago`;
    }

    const hours = Math.floor(minutes / 60);

    if (hours < 24) {
      return `${hours} hr ago`;
    }

    const days = Math.floor(hours / 24);

    if (days < 7) {
      return `${days} day${days > 1 ? "s" : ""} ago`;
    }

    return new Date(date).toLocaleDateString("en-IN");
  };

  return (
    <div className="notification-wrapper" ref={dropdownRef}>
      {/* NOTIFICATION BELL */}
      <button
        type="button"
        className={`notification-bell ${
          isOpen ? "notification-bell-active" : ""
        }`}
        onClick={toggleDropdown}
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={isOpen}
      >
        <Bell size={23} />

        {unreadCount > 0 && (
          <span className="notification-badge">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* NOTIFICATION DROPDOWN */}
      {isOpen && (
        <div className="notification-dropdown">
          {/* HEADER */}
          <div className="notification-header">
            <div>
              <h3>Notifications</h3>

              <p>
                {unreadCount > 0
                  ? `${unreadCount} unread notification${
                      unreadCount > 1 ? "s" : ""
                    }`
                  : "You're all caught up"}
              </p>
            </div>

            <button
              type="button"
              className="notification-refresh"
              onClick={fetchNotifications}
              aria-label="Refresh notifications"
              title="Refresh notifications"
            >
              <RefreshCw size={17} />
            </button>
          </div>

          {/* MARK ALL AS READ */}
          {unreadCount > 0 && (
            <div className="notification-actions">
              <button
                type="button"
                className="notification-mark-all"
                onClick={markAllAsRead}
                disabled={updating}
              >
                <CheckCheck size={17} />
                Mark all as read
              </button>
            </div>
          )}

          {/* ERROR MESSAGE */}
          {error && (
            <div className="notification-error" role="alert">
              {error}
            </div>
          )}

          {/* NOTIFICATION LIST */}
          <div className="notification-list">
            {loading ? (
              <div className="notification-empty">
                <RefreshCw size={30} className="notification-spinner" />

                <p>Loading notifications...</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="notification-empty">
                <BellOff size={38} />

                <h4>No notifications</h4>

                <p>New updates will appear here.</p>
              </div>
            ) : (
              notifications.map((notification) => (
                <button
                  type="button"
                  key={notification._id}
                  className={`notification-item ${
                    !notification.isRead ? "notification-unread" : ""
                  }`}
                  disabled={updating}
                  onClick={() => {
                    if (!notification.isRead) {
                      markAsRead(notification._id);
                    }
                  }}
                >
                  <div className={`notification-icon ${notification.type}`}>
                    {getNotificationIcon(notification.type)}
                  </div>

                  <div className="notification-content">
                    <h4>{notification.title}</h4>

                    <p>{notification.message}</p>

                    <span className="notification-time">
                      {formatTime(notification.createdAt)}
                    </span>
                  </div>

                  {!notification.isRead && (
                    <span className="notification-dot" />
                  )}
                </button>
              ))
            )}
          </div>

          {/* FOOTER */}
          <div className="notification-footer">
            Showing your latest workspace notifications.
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
