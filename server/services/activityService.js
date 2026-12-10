
const Activity = require("../models/Activity");
const Project = require("../models/Project");

// ==============================
// REAL-TIME ACTIVITY UPDATES
// ==============================

const notifyActivityUpdate = async (req, projectId) => {
  try {
    const io = req.app.get("io");

    if (!io) return;

    const project = await Project.findById(projectId)
      .select("owner members");

    if (!project) return;

    const userIds = [
      project.owner?._id || project.owner,

      ...(project.members || []).map(
        (member) => member.user?._id || member.user
      ),
    ];

    const uniqueUserIds = [
      ...new Set(
        userIds.filter(Boolean).map(String)
      ),
    ];

    for (const userId of uniqueUserIds) {
      io.to(`user:${userId}`).emit(
        "activities-updated"
      );
    }

    console.log(
      "Real-time activity update emitted"
    );
  } catch (error) {
    console.error(
      "Activity socket error:",
      error.message
    );
  }
};

// ==============================
// CREATE ACTIVITY
// ==============================

const createActivity = async (req, data) => {
  try {
    const {
      project,
      task = null,
      action,
      description,
      metadata = {},
    } = data;

    if (
      !req.user?._id ||
      !project ||
      !action ||
      !description
    ) {
      console.error(
        "Missing required activity fields"
      );

      return null;
    }

    const activity = await Activity.create({
      user: req.user._id,
      project,
      task,
      action,
      description,
      metadata,
    });

    console.log(
      `Activity recorded: ${action}`
    );

    // Send real-time update after saving

    await notifyActivityUpdate(req, project);

    return activity;
  } catch (error) {
    console.error(
      "Activity service error:",
      error.message
    );

    return null;
  }
};

module.exports = {
  createActivity,
};
