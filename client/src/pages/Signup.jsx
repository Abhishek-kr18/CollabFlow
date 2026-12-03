import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  Layers,
  User,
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

function Signup() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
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

    if (!formData.name.trim()) {
      setError("Please enter your full name.");
      return;
    }

    if (formData.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    setLoading(true);

    try {
      await api.post("/auth/signup", {
        ...formData,
        name: formData.name.trim(),
        email: formData.email.trim(),
      });

      alert("Account created successfully!");

      navigate("/login", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Something went wrong. Please try again.",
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
          <span className="auth-tagline">BUILD. ORGANIZE. ACHIEVE.</span>

          <h1>
            Turn your ideas
            <br />
            into achievements.
          </h1>

          <p>
            Create your workspace and experience a smarter way to manage
            projects, organize tasks and achieve your goals.
          </p>

          <div className="auth-features">
            <div className="auth-feature">
              <CircleCheck size={22} />
              <span>Organize Your Projects</span>
            </div>

            <div className="auth-feature">
              <CircleCheck size={22} />
              <span>Manage Tasks Effortlessly</span>
            </div>

            <div className="auth-feature">
              <CircleCheck size={22} />
              <span>Track Your Project Progress</span>
            </div>

            <div className="auth-feature">
              <CircleCheck size={22} />
              <span>Access Your Personal Workspace</span>
            </div>
          </div>
        </div>

        <div className="auth-footer">
          © {new Date().getFullYear()} CollabFlow. All rights reserved.
        </div>
      </div>

      {/* Right Signup Section */}

      <div className="auth-form-section">
        <div className="auth-form-container">
          <div className="auth-mobile-logo">
            <Layers size={30} />
            <h2>CollabFlow</h2>
          </div>

          <div className="auth-heading">
            <h1>Create your account</h1>

            <p>
              Get started with CollabFlow and build your productivity workspace.
            </p>
          </div>

          {/* Error Message */}

          {error && (
            <div className="auth-error" role="alert">
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            {/* Full Name */}

            <div className="auth-field">
              <label htmlFor="name">Full Name</label>

              <div className="auth-input-wrapper">
                <User size={20} className="auth-input-icon" />

                <input
                  id="name"
                  type="text"
                  name="name"
                  placeholder="Enter your full name"
                  value={formData.name}
                  onChange={handleChange}
                  autoComplete="name"
                  disabled={loading}
                  required
                />
              </div>
            </div>

            {/* Email Address */}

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

            {/* Password */}

            <div className="auth-field">
              <label htmlFor="password">Password</label>

              <div className="auth-input-wrapper">
                <Lock size={20} className="auth-input-icon" />

                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder="Create a password"
                  value={formData.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                  aria-describedby="password-hint"
                  minLength={8}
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

              <p id="password-hint" className="auth-password-hint">
                Password must contain at least 8 characters.
              </p>
            </div>

            {/* Signup Button */}

            <button
              type="submit"
              className="auth-submit-btn"
              disabled={loading}
            >
              {loading ? (
                <>
                  <LoaderCircle size={20} className="auth-spinner" />
                  Creating Account...
                </>
              ) : (
                <>
                  Create Account
                  <ArrowRight size={20} />
                </>
              )}
            </button>
          </form>

          {/* Login Link */}

          <p className="auth-switch">
            Already have an account? <Link to="/login">Sign In</Link>
          </p>

          <div className="auth-security">
            <Lock size={15} />
            <span>Create your personal CollabFlow workspace.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Signup;
