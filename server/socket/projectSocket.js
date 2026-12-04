const mongoose = require("mongoose");
const Project = require("../models/Project");

// REGISTER PROJECT SOCKET EVENTS
const registerProjectSocket = (socket) => {

  // PERSONAL ROOM FOR MY TASKS AND NOTIFICATIONS
  socket.join(`user:${socket.user._id}`);

  // JOIN PROJECT ROOM
  socket.on("join-project", async (projectId, callback) => {
    const respond =
      typeof callback === "function"
        ? callback
        : () => {};

    try {
      // CHECK TOKEN EXPIRATION
      if (
        socket.data.tokenExpiresAt &&
        Date.now() >= socket.data.tokenExpiresAt
      ) {
        respond({
          success: false,
          message: "Session expired"
        });

        socket.disconnect(true);
        return;
      }

      // VALIDATE PROJECT ID
      if (
        typeof projectId !== "string" ||
        !mongoose.isValidObjectId(projectId)
      ) {
        return respond({
          success: false,
          message: "Invalid project ID"
        });
      }

      // FIND PROJECT AND CHECK USER ACCESS
      const project = await Project.findOne({
        _id: projectId,
        $or: [
          { owner: socket.user._id },
          { "members.user": socket.user._id }
        ]
      }).select("_id");

      if (!project) {
        return respond({
          success: false,
          message: "Project not found or access denied"
        });
      }

      if (!socket.connected) return;

      // JOIN AUTHORIZED PROJECT ROOM
      const roomName = `project:${project._id}`;

      await socket.join(roomName);

      console.log(
        `${socket.user.name} joined ${roomName}`
      );

      respond({
        success: true,
        message: "Joined project room successfully",
        projectId: String(project._id)
      });

    } catch (error) {
      console.error(
        "Join project error:",
        error.message
      );

      respond({
        success: false,
        message: "Unable to join project room"
      });
    }
  });

  // LEAVE PROJECT ROOM
  socket.on("leave-project", async (projectId, callback) => {
    const respond =
      typeof callback === "function"
        ? callback
        : () => {};

    try {
      if (
        typeof projectId !== "string" ||
        !mongoose.isValidObjectId(projectId)
      ) {
        return respond({
          success: false,
          message: "Invalid project ID"
        });
      }

      const normalizedId =
        new mongoose.Types.ObjectId(projectId).toString();

      const roomName = `project:${normalizedId}`;

      await socket.leave(roomName);

      console.log(
        `${socket.user.name} left ${roomName}`
      );

      respond({
        success: true,
        message: "Left project room successfully"
      });

    } catch (error) {
      console.error(
        "Leave project error:",
        error.message
      );

      respond({
        success: false,
        message: "Unable to leave project room"
      });
    }
  });
};

module.exports = registerProjectSocket;