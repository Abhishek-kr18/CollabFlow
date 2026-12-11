
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  User,
  Mail,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  Save,
  CalendarDays,
  Clock,
  LogOut,
  CircleCheck,
  AlertCircle,
  LoaderCircle
} from "lucide-react";

import api from "../services/api";
import Sidebar from "../components/Sidebar";
import { disconnectSocket } from "../services/socket";
import "./Settings.css";

const Settings = () => {
  const navigate = useNavigate();

  // ================= PROFILE STATES =================

  const [user, setUser] = useState(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);

  const [profileSuccess, setProfileSuccess] = useState("");
  const [profileError, setProfileError] = useState("");

  // ================= PASSWORD STATES =================

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrentPassword, setShowCurrentPassword] =
    useState(false);

  const [showNewPassword, setShowNewPassword] =
    useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [savingPassword, setSavingPassword] = useState(false);

  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // ================= AUTHENTICATION =================

  const handleLogout = () => {
    disconnectSocket();
    sessionStorage.removeItem("token");
    navigate("/login", { replace: true });
  };

  const getAuthConfig = () => {
    const token = sessionStorage.getItem("token");

    if (!token) {
      handleLogout();
      return null;
    }

    return {
      headers: {
        Authorization: `Bearer ${token}`
      }
    };
  };

  // ================= FETCH PROFILE =================

  const fetchProfile = async () => {
    try {
      setLoading(true);
      setProfileError("");

      const config = getAuthConfig();

      if (!config) return;

      const response = await api.get(
        "/auth/profile",
        config
      );

      const profile = response.data.user;

      setUser(profile);
      setName(profile.name || "");
      setEmail(profile.email || "");

    } catch (error) {
      if (error.response?.status === 401) {
        handleLogout();
        return;
      }

      setProfileError(
        error.response?.data?.message ||
        "Unable to fetch profile"
      );

    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  // ================= UPDATE PROFILE =================

  const handleUpdateProfile = async (e) => {
    e.preventDefault();

    setProfileSuccess("");
    setProfileError("");

    if (!name.trim() || !email.trim()) {
      setProfileError("Name and email are required");
      return;
    }

    if (name.trim().length < 2) {
      setProfileError(
        "Name must contain at least 2 characters"
      );
      return;
    }

    try {
      setSavingProfile(true);

      const config = getAuthConfig();

      if (!config) return;

      const response = await api.put(
        "/auth/profile",
        {
          name: name.trim(),
          email: email.trim().toLowerCase()
        },
        config
      );

      const updatedUser = response.data.user;

      setUser(updatedUser);
      setName(updatedUser.name);
      setEmail(updatedUser.email);

      setProfileSuccess(
        response.data.message ||
        "Profile updated successfully"
      );

    } catch (error) {
      if (error.response?.status === 401) {
        handleLogout();
        return;
      }

      setProfileError(
        error.response?.data?.message ||
        "Unable to update profile"
      );

    } finally {
      setSavingProfile(false);
    }
  };

  // ================= CHANGE PASSWORD =================

  const handleChangePassword = async (e) => {
    e.preventDefault();

    setPasswordSuccess("");
    setPasswordError("");

    if (
      !currentPassword ||
      !newPassword ||
      !confirmPassword
    ) {
      setPasswordError("All password fields are required");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError(
        "Password must be at least 8 characters"
      );
      return;
    }

    if (
      new TextEncoder().encode(newPassword).length > 72
    ) {
      setPasswordError(
        "Password must not exceed 72 bytes"
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match");
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError(
        "New password must be different from current password"
      );
      return;
    }

    try {
      setSavingPassword(true);

      const config = getAuthConfig();

      if (!config) return;

      const response = await api.put(
        "/auth/change-password",
        {
          currentPassword,
          newPassword,
          confirmPassword
        },
        config
      );

      setPasswordSuccess(
        response.data.message ||
        "Password changed successfully"
      );

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);

    } catch (error) {
      if (error.response?.status === 401) {
        handleLogout();
        return;
      }

      setPasswordError(
        error.response?.data?.message ||
        "Unable to change password"
      );

    } finally {
      setSavingPassword(false);
    }
  };

  // ================= HELPER FUNCTIONS =================

  const getInitials = (fullName) => {
    if (!fullName) return "U";

    return fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word.charAt(0))
      .join("")
      .toUpperCase();
  };

  const formatDate = (date) => {
    if (!date) return "Not available";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Not available";
    }

    return parsedDate.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  };

  const hasProfileChanges =
    user &&
    (
      name.trim() !== user.name ||
      email.trim().toLowerCase() !== user.email
    );

  // ================= FRONTEND =================

  return (
    <div className="settings-layout">

      <Sidebar />

      <main className="settings-main">

        {/* PAGE HEADER */}

        <div className="settings-header">
          <div>
            <h1>Settings</h1>
            <p>
              Manage your profile and account security.
            </p>
          </div>
        </div>

        {loading ? (

          <div className="settings-loading">
            <LoaderCircle
              size={30}
              className="settings-spinner"
            />
            <p>Loading your profile...</p>
          </div>

        ) : !user ? (

          <div className="settings-card">
            <div className="settings-message error">
              <AlertCircle size={18} />
              {profileError || "Unable to load profile"}
            </div>

            <button
              className="settings-primary-btn"
              onClick={fetchProfile}
            >
              Try Again
            </button>
          </div>

        ) : (

          <div className="settings-content">

            {/* PROFILE OVERVIEW */}

            <div className="settings-profile-banner">

              <div className="settings-avatar">
                {getInitials(user.name)}
              </div>

              <div className="settings-profile-details">
                <h2>{user.name}</h2>

                <p>
                  <Mail size={16} />
                  {user.email}
                </p>

                <span className="settings-member-badge">
                  CollabFlow Member
                </span>
              </div>

            </div>

            {/* PERSONAL INFORMATION */}

            <section className="settings-card">

              <div className="settings-card-header">

                <div className="settings-card-icon">
                  <User size={22} />
                </div>

                <div>
                  <h2>Personal Information</h2>
                  <p>Update your name and email address.</p>
                </div>

              </div>

              {profileSuccess && (
                <div
                  className="settings-message success"
                  role="status"
                >
                  <CircleCheck size={18} />
                  {profileSuccess}
                </div>
              )}

              {profileError && (
                <div
                  className="settings-message error"
                  role="alert"
                >
                  <AlertCircle size={18} />
                  {profileError}
                </div>
              )}

              <form
                className="settings-form"
                onSubmit={handleUpdateProfile}
              >

                <div className="settings-field">

                  <label htmlFor="settings-name">
                    Full Name
                  </label>

                  <div className="settings-input-wrapper">
                    <User size={18} />

                    <input
                      id="settings-name"
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        setProfileSuccess("");
                        setProfileError("");
                      }}
                      placeholder="Enter your full name"
                      autoComplete="name"
                      maxLength={100}
                      required
                      disabled={savingProfile}
                    />
                  </div>

                </div>

                <div className="settings-field">

                  <label htmlFor="settings-email">
                    Email Address
                  </label>

                  <div className="settings-input-wrapper">
                    <Mail size={18} />

                    <input
                      id="settings-email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setProfileSuccess("");
                        setProfileError("");
                      }}
                      placeholder="Enter your email"
                      autoComplete="email"
                      maxLength={254}
                      required
                      disabled={savingProfile}
                    />
                  </div>

                </div>

                <div className="settings-form-actions">

                  <button
                    type="button"
                    className="settings-secondary-btn"
                    disabled={savingProfile || !hasProfileChanges}
                    onClick={() => {
                      setName(user.name);
                      setEmail(user.email);
                      setProfileError("");
                      setProfileSuccess("");
                    }}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="settings-primary-btn"
                    disabled={savingProfile || !hasProfileChanges}
                  >
                    {savingProfile ? (
                      <LoaderCircle
                        size={18}
                        className="settings-spinner"
                      />
                    ) : (
                      <Save size={18} />
                    )}

                    {savingProfile
                      ? "Saving..."
                      : "Save Changes"}
                  </button>

                </div>

              </form>

            </section>

            {/* CHANGE PASSWORD */}

            <section className="settings-card">

              <div className="settings-card-header">

                <div className="settings-card-icon security">
                  <ShieldCheck size={22} />
                </div>

                <div>
                  <h2>Change Password</h2>
                  <p>
                    Keep your account secure with a strong password.
                  </p>
                </div>

              </div>

              {passwordSuccess && (
                <div
                  className="settings-message success"
                  role="status"
                >
                  <CircleCheck size={18} />
                  {passwordSuccess}
                </div>
              )}

              {passwordError && (
                <div
                  className="settings-message error"
                  role="alert"
                >
                  <AlertCircle size={18} />
                  {passwordError}
                </div>
              )}

              <form
                className="settings-form"
                onSubmit={handleChangePassword}
              >

                {/* CURRENT PASSWORD */}

                <div className="settings-field">

                  <label htmlFor="current-password">
                    Current Password
                  </label>

                  <div className="settings-input-wrapper">

                    <Lock size={18} />

                    <input
                      id="current-password"
                      type={
                        showCurrentPassword
                          ? "text"
                          : "password"
                      }
                      value={currentPassword}
                      onChange={(e) => {
                        setCurrentPassword(e.target.value);
                        setPasswordError("");
                        setPasswordSuccess("");
                      }}
                      placeholder="Enter current password"
                      autoComplete="current-password"
                      required
                      disabled={savingPassword}
                    />

                    <button
                      type="button"
                      className="settings-eye-btn"
                      aria-label={
                        showCurrentPassword
                          ? "Hide current password"
                          : "Show current password"
                      }
                      onClick={() =>
                        setShowCurrentPassword(
                          !showCurrentPassword
                        )
                      }
                    >
                      {showCurrentPassword
                        ? <EyeOff size={18} />
                        : <Eye size={18} />}
                    </button>

                  </div>

                </div>

                {/* NEW PASSWORD */}

                <div className="settings-field">

                  <label htmlFor="new-password">
                    New Password
                  </label>

                  <div className="settings-input-wrapper">

                    <Lock size={18} />

                    <input
                      id="new-password"
                      type={
                        showNewPassword
                          ? "text"
                          : "password"
                      }
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        setPasswordError("");
                        setPasswordSuccess("");
                      }}
                      placeholder="Enter new password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      disabled={savingPassword}
                    />

                    <button
                      type="button"
                      className="settings-eye-btn"
                      aria-label={
                        showNewPassword
                          ? "Hide new password"
                          : "Show new password"
                      }
                      onClick={() =>
                        setShowNewPassword(!showNewPassword)
                      }
                    >
                      {showNewPassword
                        ? <EyeOff size={18} />
                        : <Eye size={18} />}
                    </button>

                  </div>

                  <small className="settings-hint">
                    Use at least 8 characters.
                  </small>

                </div>

                {/* CONFIRM PASSWORD */}

                <div className="settings-field">

                  <label htmlFor="confirm-password">
                    Confirm New Password
                  </label>

                  <div className="settings-input-wrapper">

                    <Lock size={18} />

                    <input
                      id="confirm-password"
                      type={
                        showConfirmPassword
                          ? "text"
                          : "password"
                      }
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setPasswordError("");
                        setPasswordSuccess("");
                      }}
                      placeholder="Confirm new password"
                      autoComplete="new-password"
                      required
                      disabled={savingPassword}
                    />

                    <button
                      type="button"
                      className="settings-eye-btn"
                      aria-label={
                        showConfirmPassword
                          ? "Hide confirmation password"
                          : "Show confirmation password"
                      }
                      onClick={() =>
                        setShowConfirmPassword(
                          !showConfirmPassword
                        )
                      }
                    >
                      {showConfirmPassword
                        ? <EyeOff size={18} />
                        : <Eye size={18} />}
                    </button>

                  </div>

                </div>

                <div className="settings-form-actions">

                  <button
                    type="submit"
                    className="settings-primary-btn"
                    disabled={
                      savingPassword ||
                      !currentPassword ||
                      !newPassword ||
                      !confirmPassword
                    }
                  >

                    {savingPassword ? (
                      <LoaderCircle
                        size={18}
                        className="settings-spinner"
                      />
                    ) : (
                      <ShieldCheck size={18} />
                    )}

                    {savingPassword
                      ? "Updating..."
                      : "Update Password"}

                  </button>

                </div>

              </form>

            </section>

            {/* ACCOUNT INFORMATION */}

            <section className="settings-card">

              <div className="settings-card-header">

                <div className="settings-card-icon">
                  <CalendarDays size={22} />
                </div>

                <div>
                  <h2>Account Information</h2>
                  <p>View your CollabFlow account details.</p>
                </div>

              </div>

              <div className="settings-account-info">

                <div className="settings-info-row">

                  <span>
                    <User size={18} />
                    Account Status
                  </span>

                  <span className="settings-active-badge">
                    Active
                  </span>

                </div>

                <div className="settings-info-row">

                  <span>
                    <CalendarDays size={18} />
                    Member Since
                  </span>

                  <strong>
                    {formatDate(user.createdAt)}
                  </strong>

                </div>

                <div className="settings-info-row">

                  <span>
                    <Clock size={18} />
                    Account Last Updated
                  </span>

                  <strong>
                    {formatDate(user.updatedAt)}
                  </strong>

                </div>

              </div>

            </section>

            {/* LOGOUT */}

            <section className="settings-card settings-logout-card">

              <div className="settings-card-header">

                <div className="settings-card-icon danger">
                  <LogOut size={22} />
                </div>

                <div>
                  <h2>Sign Out</h2>
                  <p>Log out of your current session.</p>
                </div>

              </div>

              <button
                className="settings-logout-btn"
                onClick={handleLogout}
              >
                <LogOut size={18} />
                Logout
              </button>

            </section>

          </div>

        )}

      </main>

    </div>
  );
};

export default Settings;
