
const express = require("express");

const {
  createProject,
  getProjects,
  updateProject,
  deleteProject,
  addMember,
  getMembers,
  removeMember
} = require("../controllers/projectController");

const protect = require("../middleware/authMiddleware");

const router = express.Router();

// Protect all project routes
router.use(protect);

// Project CRUD routes
router.post("/", createProject);
router.get("/", getProjects);

router.put("/:id", updateProject);
router.delete("/:id", deleteProject);

// Team collaboration routes
router.post("/:id/members", addMember);
router.get("/:id/members", getMembers);
router.delete("/:id/members/:memberId", removeMember);

module.exports = router;
 