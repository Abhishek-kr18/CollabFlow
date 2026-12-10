const mongoose = require("mongoose");
const Activity = require("../models/Activity");
const Project = require("../models/Project");

// GET ALL ACCESSIBLE ACTIVITIES

const getActivities = async (req, res) => {
  try {
    const userId = req.user._id;

    // Find projects accessible to the current user
    const projects = await Project.find({
      $or: [
        { owner: userId },
        { "members.user": userId },
      ],
    }).select("_id");

    const projectIds = projects.map(
      (project) => project._id
    );

    // Fetch activities from accessible projects
    const activities = await Activity.find({
      project: { $in: projectIds },
    })
      .populate("user", "name")
      .populate("project", "name")
      .populate("task", "title status")
      .sort({ createdAt: -1, _id: -1 })
      .limit(100);

    return res.status(200).json({
      success: true,
      message: "Activities fetched successfully",
      count: activities.length,
      activities,
    });
  } catch (error) {
    console.error(
      "Get activities error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to fetch activities",
    });
  }
};

// GET ACTIVITIES FOR A SPECIFIC PROJECT

const getProjectActivities = async (req, res) => {
  try {
    const { projectId } = req.params;
    const userId = req.user._id;

    // Validate project ID
    if (!mongoose.isValidObjectId(projectId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    // Verify project access
    const project = await Project.findOne({
      _id: projectId,
      $or: [
        { owner: userId },
        { "members.user": userId },
      ],
    }).select("_id");

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied",
      });
    }

    // Fetch project activities
    const activities = await Activity.find({
      project: projectId,
    })
      .populate("user", "name")
      .populate("project", "name")
      .populate("task", "title status")
      .sort({ createdAt: -1, _id: -1 })
      .limit(100);

    return res.status(200).json({
      success: true,
      message: "Project activities fetched successfully",
      count: activities.length,
      activities,
    });
  } catch (error) {
    console.error(
      "Get project activities error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to fetch project activities",
    });
  }
};

// EXPORT CONTROLLERS

module.exports = {
  getActivities,
  getProjectActivities,
};