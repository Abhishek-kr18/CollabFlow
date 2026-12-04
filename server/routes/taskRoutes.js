const express = require("express");

const {
  createTask,
  getTasks,
  getMyTasks,
  updateTask,
  deleteTask
} = require("../controllers/taskController");

const protect = require("../middleware/authMiddleware");

const router = express.Router();

// PROTECT ALL TASK ROUTES
router.use(protect);

// GET MY ASSIGNED TASKS
router.get("/my-tasks", getMyTasks);

// CREATE TASK
router.post("/project/:projectId", createTask);

// GET PROJECT TASKS
router.get("/project/:projectId", getTasks);

// UPDATE TASK
router.put("/:taskId", updateTask);

// DELETE TASK
router.delete("/:taskId", deleteTask);

module.exports = router;