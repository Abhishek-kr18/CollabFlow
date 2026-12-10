
const express = require("express");

const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  getTeamDashboard,
} = require("../controllers/teamController");

// Protect all team routes

router.use(protect);

// GET TEAM DASHBOARD

router.get("/", getTeamDashboard);

module.exports = router;
