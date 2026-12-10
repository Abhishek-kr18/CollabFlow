const express = require("express");

const {
  getActivities,
  getProjectActivities,
} = require("../controllers/activityController");

const protect = require("../middleware/authMiddleware");

const router = express.Router();

// Protect all activity routes
router.use(protect);

// Get all accessible activities
router.get("/", getActivities);

// Get activities for a specific project
router.get(
  "/project/:projectId",
  getProjectActivities
);

module.exports = router;