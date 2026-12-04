const jwt = require("jsonwebtoken");
const User = require("../models/User");

// SOCKET.IO AUTHENTICATION MIDDLEWARE
const socketAuth = async (socket, next) => {
  try {
    // GET TOKEN FROM SOCKET CONNECTION
    const token = socket.handshake.auth?.token;

    if (!token || typeof token !== "string") {
      return next(
        new Error("Authentication required")
      );
    }

    // VERIFY JWT TOKEN
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    // FIND AUTHENTICATED USER
    const user = await User.findById(
      decoded.userId
    ).select("_id name email");

    if (!user) {
      return next(
        new Error("User no longer exists")
      );
    }

    // STORE USER INFORMATION IN SOCKET
    socket.user = user;
    socket.data.userId = String(user._id);

    // STORE TOKEN EXPIRATION
    socket.data.tokenExpiresAt = decoded.exp
      ? decoded.exp * 1000
      : null;

    // ALLOW SOCKET CONNECTION
    next();

  } catch (error) {
    return next(
      new Error("Invalid or expired token")
    );
  }
};

module.exports = socketAuth;
