import { useEffect, useState, useRef } from "react";
import {
  Layers,
  LayoutDashboard,
  FolderOpen,
  ListTodo,
  Activity,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
} from "lucide-react";

import {
  useNavigate,
  useLocation
} from "react-router-dom";

import { disconnectSocket } from "../services/socket";

import "./Sidebar.css";

function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();

  const currentPath = location.pathname;

  const [isOpen, setIsOpen] = useState(false);

  const menuButtonRef = useRef(null);
  const closeButtonRef = useRef(null);
  const sidebarRef = useRef(null);

  // ================= NAVIGATION =================

  const navigationItems = [
    {
      name: "Dashboard",
      path: "/dashboard",
      icon: LayoutDashboard,
    },
    {
      name: "Projects",
      path: "/projects",
      icon: FolderOpen,
    },
    {
      name: "My Tasks",
      path: "/my-tasks",
      icon: ListTodo,
    },
    {
      name: "Activity Logs",
      path: "/activities",
      icon: Activity,
    },
    {
      name: "Team",
      path: "/team",
      icon: Users,
    },
    {
      name: "Settings",
      path: "/settings",
      icon: Settings,
    },
  ];

  // ================= ACTIVE ROUTE =================

  const isActive = (path) => {
    if (path === "/projects") {
      return (
        currentPath === "/projects" ||
        currentPath.startsWith("/projects/")
      );
    }

    return currentPath === path;
  };

  // ================= CLOSE SIDEBAR =================

  const closeSidebar = () => {
    setIsOpen(false);
    menuButtonRef.current?.focus();
  };

  // ================= HANDLE NAVIGATION =================

  const handleNavigation = (path) => {
    setIsOpen(false);
    navigate(path);
  };

  // Close sidebar when route changes
  useEffect(() => {
    setIsOpen(false);
  }, [currentPath]);

  // Close mobile sidebar when switching to desktop
  useEffect(() => {
    const mediaQuery = window.matchMedia(
      "(min-width: 769px)"
    );

    const handleResize = (event) => {
      if (event.matches) {
        setIsOpen(false);
      }
    };

    mediaQuery.addEventListener(
      "change",
      handleResize
    );

    return () => {
      mediaQuery.removeEventListener(
        "change",
        handleResize
      );
    };
  }, []);

  // ================= MOBILE MENU CONTROLS =================

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    closeButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      // Close with Escape key
      if (event.key === "Escape") {
        setIsOpen(false);
        menuButtonRef.current?.focus();
      }

      // Keep keyboard focus inside the open menu
      if (event.key === "Tab") {
        const focusableElements =
          sidebarRef.current?.querySelectorAll(
            "button:not([disabled]), a[href]"
          );

        if (!focusableElements?.length) return;

        const firstElement = focusableElements[0];

        const lastElement =
          focusableElements[
            focusableElements.length - 1
          ];

        if (
          event.shiftKey &&
          document.activeElement === firstElement
        ) {
          event.preventDefault();
          lastElement.focus();
        } else if (
          !event.shiftKey &&
          document.activeElement === lastElement
        ) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    };

    document.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;

      document.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [isOpen]);

  // ================= LOGOUT =================

  const handleLogout = () => {
    setIsOpen(false);

    disconnectSocket();

    sessionStorage.removeItem("token");

    navigate("/login", {
      replace: true,
    });
  };

  // ================= FRONTEND =================

  return (
    <>
      {/* MOBILE TOP NAVIGATION */}

      <header className="mobile-topbar">

        <button
          ref={menuButtonRef}
          type="button"
          className="mobile-menu-btn"
          onClick={() => setIsOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={isOpen}
          aria-controls="collabflow-sidebar"
        >
          <Menu size={26} />
        </button>

        <div className="mobile-brand">
          <Layers size={25} />
          <h2>CollabFlow</h2>
        </div>

      </header>

      {/* MOBILE BACKGROUND OVERLAY */}

      {isOpen && (
        <div
          className="sidebar-overlay"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* MAIN SIDEBAR */}

      <aside
        id="collabflow-sidebar"
        ref={sidebarRef}
        className={`sidebar ${
          isOpen ? "sidebar-open" : ""
        }`}
        aria-label="Workspace navigation"
      >

        {/* LOGO */}

        <div className="sidebar-logo">

          <Layers size={30} />

          <h2>CollabFlow</h2>

          <button
            ref={closeButtonRef}
            type="button"
            className="sidebar-close-btn"
            onClick={closeSidebar}
            aria-label="Close navigation menu"
          >
            <X size={24} />
          </button>

        </div>

        <p className="sidebar-label">
          WORKSPACE
        </p>

        {/* NAVIGATION MENU */}

        <nav
          className="sidebar-menu"
          aria-label="Main navigation"
        >

          {navigationItems.map((item) => {
            const Icon = item.icon;

            const active = isActive(item.path);

            return (
              <button
                key={item.path}
                type="button"
                className={`sidebar-link ${
                  active ? "active" : ""
                }`}
                onClick={() =>
                  handleNavigation(item.path)
                }
                aria-current={
                  active ? "page" : undefined
                }
              >
                <Icon size={20} />

                <span>{item.name}</span>
              </button>
            );
          })}

        </nav>

        {/* LOGOUT */}

        <button
          type="button"
          className="sidebar-logout"
          onClick={handleLogout}
        >
          <LogOut size={20} />

          <span>Logout</span>
        </button>

      </aside>
    </>
  );
}
export default Sidebar;