
const mongoose = require("mongoose");
const Project = require("../models/Project");
const User = require("../models/User");

// CREATE PROJECT
const createProject = async (req, res) => {
  try {
    const { name, description } = req.body || {};

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Project name is required"
      });
    }

    const project = await Project.create({
      name: name.trim(),
      description:
        typeof description === "string"
          ? description.trim()
          : "",
      owner: req.user._id,
      members: []
    });

    return res.status(201).json({
      success: true,
      message: "Project created successfully",
      project
    });
  } catch (error) {
    console.error("Create project error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};

// GET OWN AND SHARED PROJECTS
const getProjects = async (req, res) => {
  try {
    const projects = await Project.find({
      $or: [
        { owner: req.user._id },
        { "members.user": req.user._id }
      ]
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      projects
    });
  } catch (error) {
    console.error("Get projects error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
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
        message: "Valid project name is required"
      });
    }

    if (
      description !== undefined &&
      typeof description !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Description must be a string"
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
        message: "No valid fields to update"
      });
    }

    const project = await Project.findOneAndUpdate(
      {
        _id: req.params.id,
        owner: req.user._id
      },
      { $set: updates },
      {
        new: true,
        runValidators: true
      }
    );

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Project updated successfully",
      project
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID"
      });
    }

    console.error("Update project error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};

// DELETE PROJECT
const deleteProject = async (req, res) => {
  try {
    const project = await Project.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Project deleted successfully"
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID"
      });
    }

    console.error("Delete project error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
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
        message: "Email address is required"
      });
    }

    if (!["admin", "member"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid member role"
      });
    }

    const project = await Project.findOne({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied"
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase()
    }).select("_id name email");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "No registered user found with this email"
      });
    }

    if (project.owner.toString() === user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "Project owner cannot be added as a member"
      });
    }

    const updatedProject = await Project.findOneAndUpdate(
      {
        _id: project._id,
        owner: req.user._id,
        "members.user": { $ne: user._id }
      },
      {
        $push: {
          members: {
            user: user._id,
            role,
            joinedAt: new Date()
          }
        }
      },
      {
        new: true,
        runValidators: true
      }
    ).populate("members.user", "name email");

    if (!updatedProject) {
      return res.status(409).json({
        success: false,
        message: "User is already a member or access has changed"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Member added successfully",
      members: updatedProject.members
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID"
      });
    }

    console.error("Add member error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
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
        { "members.user": req.user._id }
      ]
    })
      .populate("owner", "name email")
      .populate("members.user", "name email");

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied"
      });
    }

    return res.status(200).json({
      success: true,
      owner: project.owner,
      members: project.members
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID"
      });
    }

    console.error("Get members error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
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
        message: "Invalid member ID"
      });
    }

    const project = await Project.findOneAndUpdate(
      {
        _id: id,
        owner: req.user._id,
        "members.user": memberId
      },
      {
        $pull: {
          members: {
            user: memberId
          }
        }
      },
      { new: true }
    ).populate("members.user", "name email");

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project or member not found, or access denied"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Member removed successfully",
      members: project.members
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID"
      });
    }

    console.error("Remove member error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};

module.exports = {
  createProject,
  getProjects,
  updateProject,
  deleteProject,
  addMember,
  getMembers,
  removeMember
};
