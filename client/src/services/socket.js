import { io } from "socket.io-client";

// SOCKET.IO BACKEND URL
const SOCKET_URL = "http://localhost:5000";

// CREATE SOCKET INSTANCE
const socket = io(SOCKET_URL, {
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: 5,
  reconnectionDelay: 1000,

  // SEND LATEST JWT TOKEN
  auth: (callback) => {
    callback({
      token: sessionStorage.getItem("token")
    });
  }
});

// CONNECT SOCKET
export const connectSocket = () => {
  const token = sessionStorage.getItem("token");

  if (!token) {
    return null;
  }

  if (!socket.connected) {
    socket.connect();
  }

  return socket;
};

// DISCONNECT SOCKET
export const disconnectSocket = () => {
  socket.disconnect();
};

// CONNECTION SUCCESS
socket.on("connect", () => {
  console.log("Socket connected:", socket.id);
});

// CONNECTION ERROR
socket.on("connect_error", (error) => {
  console.error(
    "Socket connection error:",
    error.message
  );
});

// DISCONNECTION
socket.on("disconnect", (reason) => {
  console.log("Socket disconnected:", reason);
});

// SESSION EXPIRATION
socket.on("session-expired", () => {
  disconnectSocket();

  sessionStorage.removeItem("token");

  window.location.replace("/login");
});

export default socket;