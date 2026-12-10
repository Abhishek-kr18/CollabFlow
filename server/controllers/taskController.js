const mongoose = require("mongoose");
const Task = require("../models/Task");
const Project = require("../models/Project");

const { createNotification } = require("../services/notificationService");

const { createActivity } = require("../services/activityService");

// CHECK PROJECT OWNER

const isProjectOwner = (project, userId) => {
  return String(project.owner) === String(userId);
};

// CHECK PROJECT MEMBER

const isProjectMember = (project, userId) => {
  return (project.members || []).some(
    (member) => String(member.user) === String(userId),
  );
};

// CHECK PROJECT ACCESS

const hasProjectAccess = (project, userId) => {
  return isProjectOwner(project, userId) || isProjectMember(project, userId);
};

// VALIDATE ASSIGNED USER

const isValidAssignee = (project, userId) => {
  if (userId === null) return true;

  if (typeof userId !== "string" || !mongoose.isValidObjectId(userId)) {
    return false;
  }

  return hasProjectAccess(project, userId);
};

// RECORD TASK ACTIVITY

const recordTaskActivity = async (
  req,
  project,
  task,
  action,
  description,
  metadata = {},
) => {
  return createActivity(req, {
    project: project._id,
    task: task._id,
    action,
    description,
    metadata: {
      projectName: project.name,
      taskTitle: task.title,
      ...metadata,
    },
  });
};

// CREATE PERSISTENT TASK NOTIFICATION

const sendTaskNotification = async (
  req,
  project,
  task,
  recipient,
  type,
  title,
  message,
) => {
  try {
    if (!recipient) return;

    // CHECK CURRENT PROJECT ACCESS

    const currentProject = await Project.findById(project._id).select(
      "owner members",
    );

    if (!currentProject || !hasProjectAccess(currentProject, recipient)) {
      return;
    }

    await createNotification(req, {
      recipient,
      sender: req.user._id,
      type,
      title,
      message,
      project: project._id,
      task: task._id,
    });
  } catch (error) {
    console.error("Task notification creation error:", error.message);
  }
};

// SEND REAL-TIME TASK UPDATES

const notifyTaskUpdate = async (req, projectId, action, affectedUsers = []) => {
  try {
    const io = req.app.get("io");

    if (!io) return;

    // RECHECK CURRENT PROJECT PERMISSIONS

    const project = await Project.findById(projectId).select("owner members");

    if (!project) return;

    const normalizedProjectId = String(project._id);

    const projectRoom = `project:${normalizedProjectId}`;

    // GET CURRENT AUTHORIZED PROJECT USERS

    const authorizedUsers = new Set([
      String(project.owner),
      ...(project.members || []).map((member) => String(member.user)),
    ]);

    // GET CONNECTED SOCKETS IN PROJECT ROOM

    const sockets = await io.in(projectRoom).fetchSockets();

    // NOTIFY ONLY AUTHORIZED SOCKETS

    for (const connectedSocket of sockets) {
      const userId = connectedSocket.data.userId;

      const expired =
        connectedSocket.data.tokenExpiresAt &&
        Date.now() >= connectedSocket.data.tokenExpiresAt;

      if (!userId || !authorizedUsers.has(String(userId)) || expired) {
        await connectedSocket.leave(projectRoom);
        continue;
      }

      connectedSocket.emit("tasks-updated", {
        projectId: normalizedProjectId,
        action,
      });
    }

    // NOTIFY AFFECTED USERS TO REFRESH MY TASKS
    // Notify all authorized project users
    // to refresh their project progress.

    for (const userId of authorizedUsers) {
      io.to(`user:${userId}`).emit("project-progress-updated", {
        projectId: normalizedProjectId,
      });
    }
    const uniqueUserIds = [
      ...new Set(affectedUsers.filter(Boolean).map(String)),
    ];

    for (const userId of uniqueUserIds) {
      io.to(`user:${userId}`).emit("my-tasks-updated");
    }

    console.log(`Real-time task event: ${action}`);
  } catch (error) {
    console.error("Task notification error:", error.message);
  }
};

// HANDLE CONTROLLER ERRORS

const handleError = (res, error, action) => {
  console.error(`${action} error:`, error.message);

  const invalidInput =
    error.name === "ValidationError" || error.name === "CastError";

  return res.status(invalidInput ? 400 : 500).json({
    success: false,
    message: invalidInput ? error.message : "Internal server error",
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
      assignedTo = null,
    } = req.body || {};

    if (!mongoose.isValidObjectId(projectId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Task title is required",
      });
    }

    const project = await Project.findById(projectId);

    if (!project || !hasProjectAccess(project, req.user._id)) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied",
      });
    }

    // ONLY OWNER CAN CREATE TASKS

    if (!isProjectOwner(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "Only the project owner can create tasks",
      });
    }

    // VALIDATE ASSIGNED USER

    if (!isValidAssignee(project, assignedTo)) {
      return res.status(400).json({
        success: false,
        message: "Assigned user must belong to this project",
      });
    }

    const task = await Task.create({
      title: title.trim(),
      description,
      priority,
      dueDate,
      assignedTo,
      project: projectId,
      createdBy: req.user._id,
    });

    await task.populate("assignedTo", "name email");

    // RECORD TASK CREATION ACTIVITY

    await recordTaskActivity(
      req,
      project,
      task,
      "task-created",
      `Created task "${task.title}".`,
      {
        priority: task.priority,
        status: task.status,
        dueDate: task.dueDate,
      },
    );

    // RECORD TASK ASSIGNMENT ACTIVITY

    if (assignedTo) {
      await recordTaskActivity(
        req,
        project,
        task,
        "task-assigned",
        `Assigned "${task.title}" to ${
          task.assignedTo?.name || "a team member"
        }.`,
        {
          assignedTo: String(assignedTo),
          assignedToName: task.assignedTo?.name || null,
        },
      );
    }

    // REAL-TIME TASK CREATED EVENT

    await notifyTaskUpdate(req, projectId, "created", [assignedTo]);

    // SEND TASK ASSIGNMENT NOTIFICATION

    if (assignedTo) {
      await sendTaskNotification(
        req,
        project,
        task,
        assignedTo,
        "task-assigned",
        "New task assigned",
        `${req.user.name || "Project owner"} assigned you "${task.title}" in ${project.name}.`,
      );
    }

    return res.status(201).json({
      success: true,
      message: "Task created successfully",
      task,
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
        message: "Invalid project ID",
      });
    }

    const project = await Project.findById(projectId);

    if (!project || !hasProjectAccess(project, req.user._id)) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied",
      });
    }

    const tasks = await Task.find({
      project: projectId,
    })
      .populate("assignedTo", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      tasks,
    });
  } catch (error) {
    return handleError(res, error, "Get tasks");
  }
};

// GET MY TASKS

const getMyTasks = async (req, res) => {
  try {
    const userId = req.user._id;

    const projects = await Project.find({
      $or: [{ owner: userId }, { "members.user": userId }],
    }).select("_id");

    const projectIds = projects.map((project) => project._id);

    const tasks = await Task.find({
      assignedTo: userId,
      project: { $in: projectIds },
    })
      .populate("project", "name description status")
      .populate("assignedTo", "name email")
      .populate("createdBy", "name email")
      .sort({ createdAt: -1 });

    const stats = {
      total: tasks.length,

      todo: tasks.filter((task) => task.status === "todo").length,

      inProgress: tasks.filter((task) => task.status === "in-progress").length,

      completed: tasks.filter((task) => task.status === "completed").length,
    };

    return res.status(200).json({
      success: true,
      message: "Assigned tasks fetched successfully",
      stats,
      tasks,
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
        message: "Invalid task ID",
      });
    }

    const task = await Task.findById(taskId);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    const project = await Project.findById(task.project);

    if (!project || !hasProjectAccess(project, req.user._id)) {
      return res.status(404).json({
        success: false,
        message: "Task not found or access denied",
      });
    }

    const isOwner = isProjectOwner(project, req.user._id);

    const isAssignedUser =
      task.assignedTo !== null &&
      task.assignedTo !== undefined &&
      String(task.assignedTo) === String(req.user._id);

    if (!isOwner && !isAssignedUser) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to update this task",
      });
    }

    const allowedFields = isOwner
      ? ["title", "description", "status", "priority", "dueDate", "assignedTo"]
      : ["status"];

    const requestedFields = Object.keys(updates);

    if (requestedFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No update fields provided",
      });
    }

    const invalidFields = requestedFields.filter(
      (field) => !allowedFields.includes(field),
    );

    if (invalidFields.length > 0) {
      return res.status(isOwner ? 400 : 403).json({
        success: false,
        message: isOwner
          ? "Invalid task update fields"
          : "Members can only update task status",
      });
    }

    // VALIDATE TASK TITLE

    if (
      updates.title !== undefined &&
      (typeof updates.title !== "string" || !updates.title.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid task title is required",
      });
    }

    // VALIDATE NEW ASSIGNED USER

    if (updates.assignedTo !== undefined) {
      if (!isValidAssignee(project, updates.assignedTo)) {
        return res.status(400).json({
          success: false,
          message: "Assigned user must belong to this project",
        });
      }
    }

    // SAVE PREVIOUS TASK VALUES

    const previousAssignedUser = task.assignedTo
      ? String(task.assignedTo)
      : null;

    const previousStatus = task.status;

    const previousTitle = task.title;

    const previousPriority = task.priority;

    // APPLY ALLOWED UPDATES

    allowedFields.forEach((field) => {
      if (updates[field] !== undefined) {
        task[field] = updates[field];
      }
    });

    // CHECK WHICH TASK DETAILS CHANGED

    const changedFields = [
      "title",
      "description",
      "priority",
      "dueDate",
    ].filter((field) => task.isModified(field));

    const taskDetailsChanged =
      changedFields.length > 0 || task.isModified("status");

    await task.save();

    // GET CURRENT ASSIGNED USER

    const currentAssignedUser = task.assignedTo
      ? String(task.assignedTo)
      : null;

    await task.populate("assignedTo", "name email");

    // CHECK IF ASSIGNMENT CHANGED

    const assignmentChanged = previousAssignedUser !== currentAssignedUser;

    const statusChanged = previousStatus !== task.status;

    // RECORD TASK UPDATE ACTIVITY

    if (changedFields.length > 0) {
      await recordTaskActivity(
        req,
        project,
        task,
        "task-updated",
        `Updated task "${task.title}".`,
        {
          changedFields,
          previousTitle,
          currentTitle: task.title,
          previousPriority,
          currentPriority: task.priority,
        },
      );
    }

    // RECORD TASK ASSIGNMENT OR REASSIGNMENT

    if (assignmentChanged) {
      const assigneeName = task.assignedTo?.name || "a team member";

      let activityAction;
      let activityDescription;

      if (!currentAssignedUser) {
        activityAction = "task-reassigned";

        activityDescription = `Removed the assignment from "${task.title}".`;
      } else if (previousAssignedUser) {
        activityAction = "task-reassigned";

        activityDescription = `Reassigned "${task.title}" to ${assigneeName}.`;
      } else {
        activityAction = "task-assigned";

        activityDescription = `Assigned "${task.title}" to ${assigneeName}.`;
      }

      await recordTaskActivity(
        req,
        project,
        task,
        activityAction,
        activityDescription,
        {
          previousAssignedUser,
          currentAssignedUser,
          assignedToName: task.assignedTo?.name || null,
        },
      );
    }

    // RECORD TASK STATUS CHANGE

    if (statusChanged) {
      const statusLabels = {
        todo: "To Do",
        "in-progress": "In Progress",
        completed: "Completed",
      };

      const oldStatus = statusLabels[previousStatus] || previousStatus;

      const newStatus = statusLabels[task.status] || task.status;

      if (task.status === "completed") {
        // RECORD TASK COMPLETION ACTIVITY

        await recordTaskActivity(
          req,
          project,
          task,
          "task-completed",
          `Completed task "${task.title}".`,
          {
            previousStatus,
            currentStatus: task.status,
          },
        );
      } else {
        await recordTaskActivity(
          req,
          project,
          task,
          "task-status-changed",
          `Changed "${task.title}" from ${oldStatus} to ${newStatus}.`,
          {
            previousStatus,
            currentStatus: task.status,
          },
        );
      }
    }

    // REAL-TIME TASK UPDATED EVENT

    await notifyTaskUpdate(req, project._id, "updated", [
      previousAssignedUser,
      currentAssignedUser,
    ]);

    const senderName = req.user.name || "A team member";

    // NOTIFY PREVIOUS ASSIGNED USER

    if (assignmentChanged && previousAssignedUser) {
      await sendTaskNotification(
        req,
        project,
        task,
        previousAssignedUser,
        "task-reassigned",
        "Task assignment removed",
        `You are no longer assigned to "${task.title}" in ${project.name}.`,
      );
    }

    // NOTIFY NEW ASSIGNED USER

    if (assignmentChanged && currentAssignedUser) {
      await sendTaskNotification(
        req,
        project,
        task,
        currentAssignedUser,
        "task-assigned",
        "New task assigned",
        `${senderName} assigned you "${task.title}" in ${project.name}.`,
      );
    }

    // NOTIFY PROJECT OWNER WHEN TASK IS COMPLETED

    if (previousStatus !== "completed" && task.status === "completed") {
      await sendTaskNotification(
        req,
        project,
        task,
        project.owner,
        "task-completed",
        "Task completed",
        `${senderName} completed "${task.title}" in ${project.name}.`,
      );
    }

    // NOTIFY ASSIGNED USER WHEN TASK DETAILS CHANGE

    if (!assignmentChanged && currentAssignedUser && taskDetailsChanged) {
      await sendTaskNotification(
        req,
        project,
        task,
        currentAssignedUser,
        "task-updated",
        "Task updated",
        `${senderName} updated "${task.title}" in ${project.name}.`,
      );
    }

    return res.status(200).json({
      success: true,
      message: "Task updated successfully",
      task,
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
        message: "Invalid task ID",
      });
    }

    const task = await Task.findById(taskId);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    const project = await Project.findById(task.project);

    if (!project || !hasProjectAccess(project, req.user._id)) {
      return res.status(404).json({
        success: false,
        message: "Task not found or access denied",
      });
    }

    // ONLY OWNER CAN DELETE TASKS

    if (!isProjectOwner(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "Only the project owner can delete tasks",
      });
    }

    const assignedUser = task.assignedTo ? String(task.assignedTo) : null;

    await task.deleteOne();

    // RECORD TASK DELETION ACTIVITY

    await recordTaskActivity(
      req,
      project,
      task,
      "task-deleted",
      `Deleted task "${task.title}".`,
      {
        previousStatus: task.status,
        previousPriority: task.priority,
        assignedTo: assignedUser,
      },
    );

    // REAL-TIME TASK DELETED EVENT

    await notifyTaskUpdate(req, project._id, "deleted", [assignedUser]);

    // NOTIFY ASSIGNED USER ABOUT TASK DELETION

    if (assignedUser) {
      await sendTaskNotification(
        req,
        project,
        task,
        assignedUser,
        "task-deleted",
        "Task deleted",
        `${req.user.name || "Project owner"} deleted "${task.title}" from ${project.name}.`,
      );
    }

    return res.status(200).json({
      success: true,
      message: "Task deleted successfully",
    });
  } catch (error) {
    return handleError(res, error, "Delete task");
  }
};

// EXPORT CONTROLLERS

module.exports = {
  createTask,
  getTasks,
  getMyTasks,
  updateTask,
  deleteTask,
};
