require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");

// Import routes
const authRoutes = require("./routes/authRoutes");
const projectRoutes = require("./routes/projectRoutes");
const taskRoutes = require("./routes/taskRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const activityRoutes = require("./routes/activityRoutes");
const teamRoutes = require("./routes/teamRoutes");

// Import socket authentication middleware
const socketAuth = require("./middleware/socketAuthMiddleware");

// Import project socket events
const registerProjectSocket = require("./socket/projectSocket");

// Initialize Express
const app = express();

// CREATE HTTP SERVER
const server = http.createServer(app);

// ALLOWED FRONTEND ORIGINS
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174"
];

// INITIALIZE SOCKET.IO
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"]
  }
});

// MAKE SOCKET.IO AVAILABLE IN CONTROLLERS
app.set("io", io);

// Middleware
app.use(
  cors({
    origin: allowedOrigins
  })
);

app.use(express.json());

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/activities", activityRoutes);
app.use("/api/team", teamRoutes);
app.use("/api/notifications", notificationRoutes);


// SOCKET.IO JWT AUTHENTICATION
io.use(socketAuth);

// SOCKET.IO CONNECTION
io.on("connection", (socket) => {
  console.log("Socket connected:", socket.id);
  console.log("Authenticated user:", socket.user.name);

  // TOKEN EXPIRATION HANDLING
  let expiryTimer;

  const expiresAt = socket.data.tokenExpiresAt;

  const checkExpiration = () => {
    if (!expiresAt) return;

    const remainingTime = expiresAt - Date.now();

    if (remainingTime <= 0) {
      socket.emit("session-expired");
      socket.disconnect(true);
      return;
    }

    expiryTimer = setTimeout(
      checkExpiration,
      Math.min(remainingTime, 2147483647)
    );
  };

  // HANDLE DISCONNECTION
  socket.on("disconnect", () => {
    clearTimeout(expiryTimer);

    console.log("Socket disconnected:", socket.id);
  });

  checkExpiration();

  // REGISTER PROJECT SOCKET EVENTS
  if (socket.connected) {
    registerProjectSocket(socket);
  }
});

// Health Check API
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "CollabFlow Backend is Running!"
  });
});

// MongoDB Atlas Connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB Atlas Connected Successfully!");

    const PORT = process.env.PORT || 5000;

    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log("Socket.IO Server Initialized!");
      console.log("Socket Authentication Enabled!");
      console.log("Project Socket Rooms Enabled!");
    });
  })
  .catch((error) => {
    console.error(
      "MongoDB Connection Error:",
      error.message
    );

    process.exit(1);
  });