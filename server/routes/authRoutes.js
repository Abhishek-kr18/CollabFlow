
const express = require("express");

const {
  signup,
  login,
  getProfile,
  updateProfile,
  changePassword
} = require("../controllers/authController");

const protect = require("../middleware/authMiddleware");

const router = express.Router();

// ================= PUBLIC ROUTES =================

router.post("/signup", signup);

router.post("/login", login);

// ================= PROTECTED ROUTES =================

router.get("/profile", protect, getProfile);

router.put("/profile", protect, updateProfile);

router.put(
  "/change-password",
  protect,
  changePassword
);

module.exports = router;
