const express = require("express");


const {
  createTask,
  getTasks,
  updateTask,
  deleteTask
} = require("../controllers/taskController");

const protect = require("../middleware/authMiddleware");

const router = express.Router();

// All task routes require authentication
router.use(protect);

// Create a task inside a project
router.post("/project/:projectId", createTask);

// Get all tasks of a project
router.get("/project/:projectId", getTasks);

// Update a task
router.put("/:taskId", updateTask);

// Delete a task
router.delete("/:taskId", deleteTask);

module.exports = router;