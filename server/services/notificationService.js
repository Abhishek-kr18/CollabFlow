const Notification = require("../models/Notification");

const createNotification = async (req, data) => {
  try {
    const {
      recipient,
      sender = null,
      type,
      title,
      message,
      project = null,
      task = null,
    } = data;

    if (!recipient) {
      return null;
    }

    // Prevent notifications to yourself
    if (sender && String(sender) === String(recipient)) {
      return null;
    }

    // Save notification in MongoDB
    const notification = await Notification.create({
      recipient,
      sender,
      type,
      title,
      message,
      project,
      task,
      isRead: false,
    });

    await notification.populate("sender", "name email");

    // Get Socket.IO instance
    const io = req.app.get("io");

    // Send notification to the recipient
    if (io) {
      io.to(`user:${recipient}`).emit(
        "notification-created",
        {
          notificationId: String(notification._id),
        }
      );
    }

    console.log(
      `Notification created: ${type}`
    );

    return notification;
  } catch (error) {
    console.error(
      "Notification service error:",
      error.message
    );

    return null;
  }
};

module.exports = {
  createNotification,
};