
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Users,
  UserPlus,
  Trash2,
  ShieldCheck,
  Mail
} from "lucide-react";

import api from "../services/api";
import Sidebar from "../components/Sidebar";
import "./ProjectTeam.css";

function ProjectTeam() {
  const { projectId } = useParams();
  const navigate = useNavigate();

  const [owner, setOwner] = useState(null);
  const [members, setMembers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState("member");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // FETCH PROJECT MEMBERS
  useEffect(() => {
    const fetchTeam = async () => {
      const token = sessionStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      try {
        const headers = {
          Authorization: `Bearer ${token}`
        };

        const [teamResponse, profileResponse] =
          await Promise.all([
            api.get(`/projects/${projectId}/members`, {
              headers
            }),
            api.get("/auth/profile", {
              headers
            })
          ]);

        setOwner(teamResponse.data.owner);
        setMembers(teamResponse.data.members || []);
        setCurrentUser(profileResponse.data.user);
      } catch (err) {
        setError(
          err.response?.data?.message ||
          "Failed to load project team"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchTeam();
  }, [projectId, navigate]);

  // CHECK PROJECT OWNER
  const isOwner =
    Boolean(owner?._id && currentUser) &&
    String(owner._id) ===
      String(currentUser._id || currentUser.id);

  // ADD TEAM MEMBER
  const handleAddMember = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!email.trim()) {
      setError("Email address is required");
      return;
    }

    setSaving(true);

    try {
      const token = sessionStorage.getItem("token");

      const response = await api.post(
        `/projects/${projectId}/members`,
        {
          email: email.trim().toLowerCase(),
          role
        },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setMembers(response.data.members || []);
      setSuccess("Team member added successfully!");

      setEmail("");
      setRole("member");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to add team member"
      );
    } finally {
      setSaving(false);
    }
  };

  // REMOVE TEAM MEMBER
  const handleRemoveMember = async (memberId) => {
    const confirmed = window.confirm(
      "Are you sure you want to remove this member?"
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setRemovingId(memberId);

    try {
      const token = sessionStorage.getItem("token");

      const response = await api.delete(
        `/projects/${projectId}/members/${memberId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setMembers(response.data.members || []);
      setSuccess("Team member removed successfully!");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to remove team member"
      );
    } finally {
      setRemovingId(null);
    }
  };

  const busy = saving || removingId !== null;

  return (
    <div className="dashboard-layout">
      <Sidebar />

      <main className="team-content">

        {/* BACK BUTTON */}
        <button
          className="team-back-btn"
          onClick={() => navigate("/dashboard")}
        >
          <ArrowLeft size={18} />
          Back to Dashboard
        </button>

        {/* PAGE HEADER */}
        <div className="team-header">
          <div>
            <h1>Project Team</h1>
            <p>
              Manage your project members and collaborate
              effectively.
            </p>
          </div>

          <div className="team-count">
            <Users size={20} />
            {members.length + (owner ? 1 : 0)} Members
          </div>
        </div>

        {/* MESSAGES */}
        {error && (
          <div className="team-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="team-success" role="status">
            {success}
          </div>
        )}

        {loading ? (
          <p>Loading project team...</p>
        ) : (
          <>
            {/* ADD MEMBER FORM */}
            {isOwner && (
              <section className="team-card">

                <div className="team-card-header">
                  <div className="team-card-icon">
                    <UserPlus size={24} />
                  </div>

                  <div>
                    <h2>Add Team Member</h2>
                    <p>
                      Add a registered CollabFlow user
                      to your project.
                    </p>
                  </div>
                </div>

                <form
                  className="team-form"
                  onSubmit={handleAddMember}
                >
                  <div className="team-form-group">
                    <label htmlFor="member-email">
                      Email Address
                    </label>

                    <div className="team-input-wrapper">
                      <Mail size={18} />

                      <input
                        id="member-email"
                        type="email"
                        placeholder="Enter user's email"
                        value={email}
                        onChange={(e) =>
                          setEmail(e.target.value)
                        }
                        disabled={busy}
                        required
                      />
                    </div>
                  </div>

                  <div className="team-form-group">
                    <label htmlFor="member-role">
                      Role
                    </label>

                    <select
                      id="member-role"
                      value={role}
                      onChange={(e) =>
                        setRole(e.target.value)
                      }
                      disabled={busy}
                    >
                      <option value="member">
                        Member
                      </option>

                      <option value="admin">
                        Admin
                      </option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="team-add-btn"
                    disabled={busy || !email.trim()}
                  >
                    <UserPlus size={18} />

                    {saving
                      ? "Adding Member..."
                      : "Add Member"}
                  </button>
                </form>
              </section>
            )}

            {/* TEAM MEMBERS LIST */}
            <section className="team-card">

              <div className="team-card-header">
                <div className="team-card-icon">
                  <Users size={24} />
                </div>

                <div>
                  <h2>Team Members</h2>
                  <p>
                    People who have access to this project.
                  </p>
                </div>
              </div>

              <div className="team-members-list">

                {/* PROJECT OWNER */}
                {owner && (
                  <div className="team-member">

                    <div className="team-avatar owner-avatar">
                      {owner.name?.charAt(0).toUpperCase()}
                    </div>

                    <div className="team-member-info">
                      <h3>{owner.name}</h3>
                      <p>{owner.email}</p>
                    </div>

                    <span className="team-role owner-role">
                      <ShieldCheck size={15} />
                      Owner
                    </span>

                  </div>
                )}

                {/* OTHER MEMBERS */}
                {members.map((member) => (
                  <div
                    className="team-member"
                    key={member._id || member.user?._id}
                  >
                    <div className="team-avatar">
                      {member.user?.name
                        ?.charAt(0)
                        .toUpperCase() || "?"}
                    </div>

                    <div className="team-member-info">
                      <h3>
                        {member.user?.name || "Unknown User"}
                      </h3>

                      <p>
                        {member.user?.email || "Unavailable"}
                      </p>
                    </div>

                    <span
                      className={`team-role ${member.role}-role`}
                    >
                      {member.role === "admin"
                        ? "Admin"
                        : "Member"}
                    </span>

                    {isOwner && member.user?._id && (
                      <button
                        className="team-remove-btn"
                        title="Remove member"
                        aria-label="Remove member"
                        disabled={busy}
                        onClick={() =>
                          handleRemoveMember(member.user._id)
                        }
                      >
                        <Trash2 size={18} />
                        {removingId === member.user._id
                          ? "Removing..."
                          : "Remove"}
                      </button>
                    )}
                  </div>
                ))}

                {members.length === 0 && (
                  <div className="team-empty">
                    <Users size={35} />
                    <h3>No additional team members</h3>
                    <p>
                      {isOwner
                        ? "Add members to start collaborating."
                        : "No other members have been added."}
                    </p>
                  </div>
                )}

              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default ProjectTeam;
