const mongoose = require("mongoose");
const Task = require("../models/Task");
const Project = require("../models/Project");

// CHECK PROJECT OWNER
const isProjectOwner = (project, userId) => {
  return String(project.owner) === String(userId);
};

// CHECK PROJECT MEMBER
const isProjectMember = (project, userId) => {
  return (project.members || []).some(
    (member) => String(member.user) === String(userId)
  );
};

// CHECK PROJECT ACCESS
const hasProjectAccess = (project, userId) => {
  return (
    isProjectOwner(project, userId) ||
    isProjectMember(project, userId)
  );
};

// VALIDATE ASSIGNED USER
const isValidAssignee = (project, userId) => {
  if (userId === null) return true;

  if (
    typeof userId !== "string" ||
    !mongoose.isValidObjectId(userId)
  ) {
    return false;
  }

  return hasProjectAccess(project, userId);
};

// HANDLE CONTROLLER ERRORS
const handleError = (res, error, action) => {
  console.error(`${action} error:`, error.message);

  const invalidInput =
    error.name === "ValidationError" ||
    error.name === "CastError";

  return res.status(invalidInput ? 400 : 500).json({
    success: false,
    message: invalidInput
      ? error.message
      : "Internal server error"
  });
};

// CREATE TASK
const createTask = async (req, res) => {
  try {
    const { projectId } = req.params;

    const {
      title,
      description,
      priority,
      dueDate,
      assignedTo = null
    } = req.body || {};

    if (!mongoose.isValidObjectId(projectId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID"
      });
    }

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Task title is required"
      });
    }

    const project = await Project.findById(projectId);

    if (
      !project ||
      !hasProjectAccess(project, req.user._id)
    ) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied"
      });
    }

    // ONLY OWNER CAN CREATE TASKS
    if (!isProjectOwner(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "Only the project owner can create tasks"
      });
    }

    // VALIDATE ASSIGNED USER
    if (!isValidAssignee(project, assignedTo)) {
      return res.status(400).json({
        success: false,
        message: "Assigned user must belong to this project"
      });
    }

    const task = await Task.create({
      title: title.trim(),
      description,
      priority,
      dueDate,
      assignedTo,
      project: projectId,
      createdBy: req.user._id
    });

    await task.populate("assignedTo", "name email");

    return res.status(201).json({
      success: true,
      message: "Task created successfully",
      task
    });

  } catch (error) {
    return handleError(res, error, "Create task");
  }
};

// GET ALL TASKS OF A PROJECT
const getTasks = async (req, res) => {
  try {
    const { projectId } = req.params;

    if (!mongoose.isValidObjectId(projectId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID"
      });
    }

    const project = await Project.findById(projectId);

    if (
      !project ||
      !hasProjectAccess(project, req.user._id)
    ) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied"
      });
    }

    const tasks = await Task.find({
      project: projectId
    })
      .populate("assignedTo", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      tasks
    });

  } catch (error) {
    return handleError(res, error, "Get tasks");
  }
};

// GET MY TASKS - NEW FUNCTION
const getMyTasks = async (req, res) => {
  try {
    const userId = req.user._id;

    // FIND PROJECTS ACCESSIBLE TO CURRENT USER
    const projects = await Project.find({
      $or: [
        { owner: userId },
        { "members.user": userId }
      ]
    }).select("_id");

    const projectIds = projects.map(
      (project) => project._id
    );

    // FIND TASKS ASSIGNED TO CURRENT USER
    const tasks = await Task.find({
      assignedTo: userId,
      project: { $in: projectIds }
    })
      .populate("project", "name description status")
      .populate("assignedTo", "name email")
      .populate("createdBy", "name email")
      .sort({ createdAt: -1 });

    // CALCULATE TASK STATISTICS
    const stats = {
      total: tasks.length,

      todo: tasks.filter(
        (task) => task.status === "todo"
      ).length,

      inProgress: tasks.filter(
        (task) => task.status === "in-progress"
      ).length,

      completed: tasks.filter(
        (task) => task.status === "completed"
      ).length
    };

    return res.status(200).json({
      success: true,
      message: "Assigned tasks fetched successfully",
      stats,
      tasks
    });

  } catch (error) {
    return handleError(res, error, "Get my tasks");
  }
};

// UPDATE TASK
const updateTask = async (req, res) => {
  try {
    const { taskId } = req.params;
    const updates = req.body || {};

    if (!mongoose.isValidObjectId(taskId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID"
      });
    }

    const task = await Task.findById(taskId);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found"
      });
    }

    const project = await Project.findById(task.project);

    if (
      !project ||
      !hasProjectAccess(project, req.user._id)
    ) {
      return res.status(404).json({
        success: false,
        message: "Task not found or access denied"
      });
    }

    const isOwner = isProjectOwner(
      project,
      req.user._id
    );

    const isAssignedUser =
      task.assignedTo !== null &&
      task.assignedTo !== undefined &&
      String(task.assignedTo) === String(req.user._id);

    // ONLY OWNER OR ASSIGNED MEMBER CAN UPDATE
    if (!isOwner && !isAssignedUser) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to update this task"
      });
    }

    // OWNER CAN UPDATE ALL ALLOWED FIELDS
    // ASSIGNED MEMBER CAN UPDATE STATUS ONLY
    const allowedFields = isOwner
      ? [
          "title",
          "description",
          "status",
          "priority",
          "dueDate",
          "assignedTo"
        ]
      : ["status"];

    const requestedFields = Object.keys(updates);

    if (requestedFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No update fields provided"
      });
    }

    const invalidFields = requestedFields.filter(
      (field) => !allowedFields.includes(field)
    );

    if (invalidFields.length > 0) {
      return res.status(isOwner ? 400 : 403).json({
        success: false,
        message: isOwner
          ? "Invalid task update fields"
          : "Members can only update task status"
      });
    }

    // VALIDATE TASK TITLE
    if (
      updates.title !== undefined &&
      (
        typeof updates.title !== "string" ||
        !updates.title.trim()
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid task title is required"
      });
    }

    // VALIDATE NEW ASSIGNED USER
    if (updates.assignedTo !== undefined) {
      if (!isValidAssignee(project, updates.assignedTo)) {
        return res.status(400).json({
          success: false,
          message: "Assigned user must belong to this project"
        });
      }
    }

    allowedFields.forEach((field) => {
      if (updates[field] !== undefined) {
        task[field] = updates[field];
      }
    });

    await task.save();

    await task.populate("assignedTo", "name email");

    return res.status(200).json({
      success: true,
      message: "Task updated successfully",
      task
    });

  } catch (error) {
    return handleError(res, error, "Update task");
  }
};

// DELETE TASK
const deleteTask = async (req, res) => {
  try {
    const { taskId } = req.params;

    if (!mongoose.isValidObjectId(taskId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID"
      });
    }

    const task = await Task.findById(taskId);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found"
      });
    }

    const project = await Project.findById(task.project);

    if (
      !project ||
      !hasProjectAccess(project, req.user._id)
    ) {
      return res.status(404).json({
        success: false,
        message: "Task not found or access denied"
      });
    }

    // ONLY OWNER CAN DELETE TASKS
    if (!isProjectOwner(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "Only the project owner can delete tasks"
      });
    }

    await task.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Task deleted successfully"
    });

  } catch (error) {
    return handleError(res, error, "Delete task");
  }
};

module.exports = {
  createTask,
  getTasks,
  getMyTasks,
  updateTask,
  deleteTask
};