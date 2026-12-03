import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  Layers,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  CircleCheck,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import api from "../services/api";
import "./Auth.css";

function Login() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/auth/login", formData);

      sessionStorage.setItem("token", response.data.token);

      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || "Login failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Left Branding Section */}

      <div className="auth-branding">
        <div className="auth-logo">
          <Layers size={36} />
          <h2>CollabFlow</h2>
        </div>

        <div className="auth-brand-content">
          <span className="auth-tagline">YOUR PRODUCTIVITY WORKSPACE</span>

          <h1>
            Great teamwork
            <br />
            starts here.
          </h1>

          <p>
            Manage your projects, organize your tasks, and track your progress —
            all in one powerful workspace.
          </p>

          <div className="auth-features">
            <div className="auth-feature">
              <CircleCheck size={22} />
              <span>Smart Project Management</span>
            </div>

            <div className="auth-feature">
              <CircleCheck size={22} />
              <span>Interactive Kanban Board</span>
            </div>

            <div className="auth-feature">
              <CircleCheck size={22} />
              <span>Dynamic Progress Tracking</span>
            </div>

            <div className="auth-feature">
              <CircleCheck size={22} />
              <span>Secure User Authentication</span>
            </div>
          </div>
        </div>

        <div className="auth-footer">
          © {new Date().getFullYear()} CollabFlow. All rights reserved.
        </div>
      </div>

      {/* Right Login Section */}

      <div className="auth-form-section">
        <div className="auth-form-container">
          <div className="auth-mobile-logo">
            <Layers size={30} />
            <h2>CollabFlow</h2>
          </div>

          <div className="auth-heading">
            <h1>Welcome back!</h1>

            <p>Enter your credentials to access your workspace.</p>
          </div>

          {error && (
            <div className="auth-error" role="alert">
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            {/* Email Input */}

            <div className="auth-field">
              <label htmlFor="email">Email Address</label>

              <div className="auth-input-wrapper">
                <Mail size={20} className="auth-input-icon" />

                <input
                  id="email"
                  type="email"
                  name="email"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChange={handleChange}
                  autoComplete="email"
                  disabled={loading}
                  required
                />
              </div>
            </div>

            {/* Password Input */}

            <div className="auth-field">
              <label htmlFor="password">Password</label>

              <div className="auth-input-wrapper">
                <Lock size={20} className="auth-input-icon" />

                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                  autoComplete="current-password"
                  disabled={loading}
                  required
                />

                <button
                  type="button"
                  className="auth-password-toggle"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            {/* Login Button */}

            <button
              type="submit"
              className="auth-submit-btn"
              disabled={loading}
            >
              {loading ? (
                <>
                  <LoaderCircle size={20} className="auth-spinner" />
                  Logging in...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight size={20} />
                </>
              )}
            </button>
          </form>

          <p className="auth-switch">
            Don't have an account? <Link to="/signup">Create an account</Link>
          </p>

          <div className="auth-security">
            <Lock size={15} />
            <span>Sign in to access your workspace.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
