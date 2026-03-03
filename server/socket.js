// server/socket.js
const socketIO = require('socket.io');

let io;

const initializeSocket = (server) => {
  io = socketIO(server, {
    cors: {
      origin: "http://localhost:5173", // Your frontend URL
      credentials: true
    }
  });

  // Middleware to authenticate socket connections
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    
    if (!token) {
      return next(new Error('Authentication required'));
    }
    
    // You can verify JWT here if needed
    // For now, just accept the connection
    socket.userId = socket.handshake.auth.userId;
    socket.userType = socket.handshake.auth.userType;
    next();
  });

  io.on('connection', (socket) => {
    console.log(`🔌 User connected: ${socket.userId} (${socket.userType})`);

    // Join user to their personal room
    if (socket.userId) {
      socket.join(`user-${socket.userId}`);
      console.log(`User joined room: user-${socket.userId}`);
    }

    // Handle disconnection
    socket.on('disconnect', () => {
      console.log(`🔌 User disconnected: ${socket.userId}`);
    });

    // Handle status updates from companies
    socket.on('status-updated', (data) => {
      console.log('📨 Status update received:', data);
      
      // Emit to the specific user
      io.to(`user-${data.userId}`).emit('status-updated', {
        applicationId: data.applicationId,
        newStatus: data.newStatus,
        jobTitle: data.jobTitle,
        companyName: data.companyName,
        timestamp: new Date()
      });
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized');
  }
  return io;
};

module.exports = { initializeSocket, getIO };
expalin it to me line by line