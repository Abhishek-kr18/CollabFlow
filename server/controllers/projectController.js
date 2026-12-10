const mongoose = require("mongoose");
const Project = require("../models/Project");
const User = require("../models/User");

const {
  createNotification,
} = require("../services/notificationService");

const {
  createActivity,
} = require("../services/activityService");

// NOTIFY USERS ABOUT PROJECT CHANGES

const notifyUsers = (req, userIds) => {
  const io = req.app.get("io");

  if (!io) return;

  const uniqueIds = [
    ...new Set(userIds.filter(Boolean).map(String)),
  ];

  uniqueIds.forEach((userId) => {
    io.to(`user:${userId}`).emit("projects-updated");
  });
};

// GET ALL PROJECT USER IDS

const getProjectUserIds = (project) => {
  return [
    project.owner?._id || project.owner,
    ...(project.members || []).map(
      (member) => member.user?._id || member.user
    ),
  ];
};

// CREATE PROJECT

const createProject = async (req, res) => {
  try {
    const { name, description } = req.body || {};

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Project name is required",
      });
    }

    const project = await Project.create({
      name: name.trim(),
      description:
        typeof description === "string"
          ? description.trim()
          : "",
      owner: req.user._id,
      members: [],
    });

    // RECORD PROJECT CREATION ACTIVITY

    await createActivity(req, {
      project: project._id,
      action: "project-created",
      description: `Created project "${project.name}".`,
      metadata: {
        projectName: project.name,
      },
    });

    // REAL-TIME PROJECT NOTIFICATION

    notifyUsers(req, [req.user._id]);

    return res.status(201).json({
      success: true,
      message: "Project created successfully",
      project,
    });
  } catch (error) {
    console.error("Create project error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// GET OWN AND SHARED PROJECTS

const getProjects = async (req, res) => {
  try {
    const projects = await Project.find({
      $or: [
        { owner: req.user._id },
        { "members.user": req.user._id },
      ],
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      projects,
    });
  } catch (error) {
    console.error("Get projects error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// UPDATE PROJECT

const updateProject = async (req, res) => {
  try {
    const { name, description } = req.body || {};

    if (
      name !== undefined &&
      (typeof name !== "string" || !name.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid project name is required",
      });
    }

    if (
      description !== undefined &&
      typeof description !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Description must be a string",
      });
    }

    const updates = {};

    if (name !== undefined) {
      updates.name = name.trim();
    }

    if (description !== undefined) {
      updates.description = description.trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields to update",
      });
    }

    const project = await Project.findOneAndUpdate(
      {
        _id: req.params.id,
        owner: req.user._id,
      },
      { $set: updates },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied",
      });
    }

    // RECORD PROJECT UPDATE ACTIVITY

    await createActivity(req, {
      project: project._id,
      action: "project-updated",
      description: `Updated project "${project.name}".`,
      metadata: {
        projectName: project.name,
        updatedFields: Object.keys(updates),
      },
    });

    // NOTIFY PROJECT USERS

    notifyUsers(req, getProjectUserIds(project));

    return res.status(200).json({
      success: true,
      message: "Project updated successfully",
      project,
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    console.error("Update project error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// DELETE PROJECT

const deleteProject = async (req, res) => {
  try {
    const project = await Project.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied",
      });
    }

    // RECORD PROJECT DELETION ACTIVITY

    await createActivity(req, {
      project: project._id,
      action: "project-deleted",
      description: `Deleted project "${project.name}".`,
      metadata: {
        projectName: project.name,
      },
    });

    // SOCKET.IO PROJECT ROOM CLEANUP

    const io = req.app.get("io");

    if (io) {
      const projectId = String(project._id);
      const roomName = `project:${projectId}`;

      // REMOVE ALL USERS FROM PROJECT ROOM

      io.in(roomName).socketsLeave(roomName);

      // NOTIFY PROJECT OWNER AND MEMBERS

      getProjectUserIds(project)
        .filter(Boolean)
        .forEach((userId) => {
          io.to(`user:${userId}`).emit(
            "project-access-revoked",
            {
              projectId,
              reason: "project-deleted",
            }
          );
        });

      notifyUsers(req, getProjectUserIds(project));
    }

    // SAVE PROJECT DELETION NOTIFICATIONS

    const memberIds = [
      ...new Set(
        (project.members || [])
          .map((member) => member.user)
          .filter(Boolean)
          .map(String)
      ),
    ];

    for (const memberId of memberIds) {
      await createNotification(req, {
        recipient: memberId,
        sender: req.user._id,
        type: "project-removed",
        title: "Project deleted",
        message:
          "A project you were a member of has been deleted by its owner.",
        project: null,
        task: null,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Project deleted successfully",
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    console.error("Delete project error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// ADD PROJECT MEMBER

const addMember = async (req, res) => {
  try {
    const { email, role = "member" } = req.body || {};

    if (typeof email !== "string" || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: "Email address is required",
      });
    }

    if (!["admin", "member"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid member role",
      });
    }

    const project = await Project.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select("_id name email");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "No registered user found with this email",
      });
    }

    if (project.owner.toString() === user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "Project owner cannot be added as a member",
      });
    }

    const updatedProject = await Project.findOneAndUpdate(
      {
        _id: project._id,
        owner: req.user._id,
        "members.user": { $ne: user._id },
      },
      {
        $push: {
          members: {
            user: user._id,
            role,
            joinedAt: new Date(),
          },
        },
      },
      {
        new: true,
        runValidators: true,
      }
    ).populate("members.user", "name email");

    if (!updatedProject) {
      return res.status(409).json({
        success: false,
        message: "User is already a member or access has changed",
      });
    }

    // RECORD MEMBER ADDED ACTIVITY

    await createActivity(req, {
      project: updatedProject._id,
      action: "member-added",
      description: `Added ${user.name} to "${updatedProject.name}" as a ${role}.`,
      metadata: {
        memberId: String(user._id),
        memberName: user.name,
        projectName: updatedProject.name,
        role,
      },
    });

    // REAL-TIME MEMBER NOTIFICATION

    const io = req.app.get("io");

    if (io) {
      io.to(`user:${user._id}`).emit(
        "project-access-granted",
        {
          projectId: String(updatedProject._id),
        }
      );

      notifyUsers(
        req,
        getProjectUserIds(updatedProject)
      );
    }

    // SAVE PROJECT INVITATION NOTIFICATION

    await createNotification(req, {
      recipient: user._id,
      sender: req.user._id,
      type: "project-invitation",
      title: "Added to a project",
      message:
        `${req.user.name || "Project owner"} added you to "${updatedProject.name}" as a ${role}.`,
      project: updatedProject._id,
      task: null,
    });

    return res.status(200).json({
      success: true,
      message: "Member added successfully",
      members: updatedProject.members,
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    console.error("Add member error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// GET PROJECT MEMBERS

const getMembers = async (req, res) => {
  try {
    const project = await Project.findOne({
      _id: req.params.id,
      $or: [
        { owner: req.user._id },
        { "members.user": req.user._id },
      ],
    })
      .populate("owner", "name email")
      .populate("members.user", "name email");

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied",
      });
    }

    return res.status(200).json({
      success: true,
      owner: project.owner,
      members: project.members,
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    console.error("Get members error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// REMOVE PROJECT MEMBER

const removeMember = async (req, res) => {
  try {
    const { id, memberId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(memberId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid member ID",
      });
    }

    const project = await Project.findOneAndUpdate(
      {
        _id: id,
        owner: req.user._id,
        "members.user": memberId,
      },
      {
        $pull: {
          members: {
            user: memberId,
          },
        },
      },
      { new: true }
    ).populate("members.user", "name email");

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project or member not found, or access denied",
      });
    }

    const normalizedMemberId =
      new mongoose.Types.ObjectId(memberId).toString();

    // REVOKE SOCKET ROOM ACCESS

    const io = req.app.get("io");

    if (io) {
      const projectId = String(project._id);

      const projectRoom = `project:${projectId}`;
      const userRoom = `user:${normalizedMemberId}`;

      // REMOVE MEMBER FROM PROJECT ROOM

      io.in(userRoom).socketsLeave(projectRoom);

      // NOTIFY REMOVED MEMBER

      io.to(userRoom).emit(
        "project-access-revoked",
        {
          projectId,
          reason: "member-removed",
        }
      );

      // NOTIFY ALL AFFECTED USERS

      notifyUsers(req, [
        ...getProjectUserIds(project),
        normalizedMemberId,
      ]);
    }

    // RECORD MEMBER REMOVAL ACTIVITY

    await createActivity(req, {
      project: project._id,
      action: "member-removed",
      description: `Removed a team member from "${project.name}".`,
      metadata: {
        memberId: normalizedMemberId,
        projectName: project.name,
      },
    });

    // SAVE PROJECT REMOVAL NOTIFICATION

    await createNotification(req, {
      recipient: normalizedMemberId,
      sender: req.user._id,
      type: "project-removed",
      title: "Project access removed",
      message:
        "Your access to a project has been removed by the project owner.",
      project: null,
      task: null,
    });

    return res.status(200).json({
      success: true,
      message: "Member removed successfully",
      members: project.members,
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    console.error("Remove member error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// EXPORT CONTROLLERS

module.exports = {
  createProject,
  getProjects,
  updateProject,
  deleteProject,
  addMember,
  getMembers,
  removeMember,
};