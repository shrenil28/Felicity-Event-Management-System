const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const Team = require('./models/team');
const Message = require('./models/message');
const User = require('./models/user');

// Track online users: Map<teamId, Set<userId>>
const onlineUsers = new Map();
// Track typing users: Map<teamId, Map<userId, timeoutId>>
const typingUsers = new Map();

// Setup Socket.IO server with authentication and event handlers
function setupSocket(server) {
  const io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:5173',
      credentials: true
    }
  });

  // Authentication middleware — verify JWT from cookie or auth header
  io.use(async (socket, next) => {
    try {
      // Try cookie first, then auth query param
      const cookieHeader = socket.handshake.headers.cookie;
      let token = null;

      if (cookieHeader) {
        const cookies = cookieHeader.split(';').reduce((acc, c) => {
          const [key, val] = c.trim().split('=');
          acc[key] = val;
          return acc;
        }, {});
        token = cookies.token;
      }

      // Fallback to query param (for cases where cookie doesn't work cross-origin)
      if (!token) {
        token = socket.handshake.auth?.token;
      }

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('firstName lastName email role');
      if (!user) {
        return next(new Error('User not found'));
      }

      socket.user = {
        id: decoded.id,
        role: decoded.role,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email
      };
      next();
    } catch (err) {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.user.email}`);

    // ── Join a team chat room ──
    socket.on('join-team', async (teamId) => {
      try {
        // Verify the user is a member of this team
        const team = await Team.findById(teamId);
        if (!team) {
          return socket.emit('error', { message: 'Team not found' });
        }

        const isMember = team.members.some(
          m => m.userID.toString() === socket.user.id
        );
        if (!isMember) {
          return socket.emit('error', { message: 'You are not a member of this team' });
        }

        const roomId = `team-${teamId}`;
        socket.join(roomId);
        socket.currentTeam = teamId;

        // Track online status
        if (!onlineUsers.has(teamId)) {
          onlineUsers.set(teamId, new Set());
        }
        onlineUsers.get(teamId).add(socket.user.id);

        // Broadcast online status to room
        io.to(roomId).emit('online-users', Array.from(onlineUsers.get(teamId)));

        // Mark unread messages as read
        await Message.updateMany(
          { teamID: teamId, readBy: { $ne: socket.user.id } },
          { $addToSet: { readBy: socket.user.id } }
        );

        console.log(`${socket.user.email} joined team room ${teamId}`);
      } catch (err) {
        socket.emit('error', { message: 'Failed to join team chat' });
      }
    });

    // ── Leave a team chat room ──
    socket.on('leave-team', (teamId) => {
      const roomId = `team-${teamId}`;
      socket.leave(roomId);

      if (onlineUsers.has(teamId)) {
        onlineUsers.get(teamId).delete(socket.user.id);
        io.to(roomId).emit('online-users', Array.from(onlineUsers.get(teamId)));
      }

      // Clear typing
      clearTyping(teamId, socket.user.id, io);
      socket.currentTeam = null;
    });

    // ── Send a message ──
    socket.on('send-message', async (data) => {
      try {
        const { teamId, content, type, fileUrl, fileName } = data;

        if (!content || !content.trim()) {
          return socket.emit('error', { message: 'Message cannot be empty' });
        }

        if (content.length > 5000) {
          return socket.emit('error', { message: 'Message too long (max 5000 chars)' });
        }

        // Verify membership
        const team = await Team.findById(teamId);
        if (!team) return socket.emit('error', { message: 'Team not found' });

        const isMember = team.members.some(
          m => m.userID.toString() === socket.user.id
        );
        if (!isMember) return socket.emit('error', { message: 'Not a team member' });

        // Detect links in text messages
        let messageType = type || 'text';
        if (messageType === 'text') {
          const urlRegex = /https?:\/\/[^\s]+/;
          if (urlRegex.test(content)) {
            messageType = 'link';
          }
        }

        // Save to database
        const message = await Message.create({
          teamID: teamId,
          senderID: socket.user.id,
          type: messageType,
          content: content.trim(),
          fileUrl: fileUrl || undefined,
          fileName: fileName || undefined,
          readBy: [socket.user.id] // Sender has read it
        });

        // Populate sender info for broadcast
        const populatedMsg = await Message.findById(message._id)
          .populate('senderID', 'firstName lastName email');

        const roomId = `team-${teamId}`;
        io.to(roomId).emit('new-message', populatedMsg);

        // Clear typing indicator for sender
        clearTyping(teamId, socket.user.id, io);

        // Notify members who are NOT in the room (unread notification)
        const onlineInRoom = onlineUsers.get(teamId) || new Set();
        const offlineMembers = team.members.filter(
          m => !onlineInRoom.has(m.userID.toString())
        );
        // The unread count will be handled by the frontend querying unread counts
      } catch (err) {
        console.error('Send message error:', err);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // ── Typing indicators ──
    socket.on('typing-start', (teamId) => {
      const roomId = `team-${teamId}`;

      if (!typingUsers.has(teamId)) {
        typingUsers.set(teamId, new Map());
      }

      // Clear existing timeout for this user
      const teamTyping = typingUsers.get(teamId);
      if (teamTyping.has(socket.user.id)) {
        clearTimeout(teamTyping.get(socket.user.id));
      }

      // Auto-clear typing after 3 seconds of no typing events
      const timeout = setTimeout(() => {
        clearTyping(teamId, socket.user.id, io);
      }, 3000);
      teamTyping.set(socket.user.id, timeout);

      // Broadcast to others
      socket.to(roomId).emit('user-typing', {
        userId: socket.user.id,
        firstName: socket.user.firstName,
        isTyping: true
      });
    });

    socket.on('typing-stop', (teamId) => {
      clearTyping(teamId, socket.user.id, io);
    });

    // ── Mark messages as read ──
    socket.on('mark-read', async (teamId) => {
      try {
        await Message.updateMany(
          { teamID: teamId, readBy: { $ne: socket.user.id } },
          { $addToSet: { readBy: socket.user.id } }
        );
      } catch (err) {
        // Silent fail for read receipts
      }
    });

    // ── Disconnect ──
    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.user.email}`);

      // Remove from all tracked rooms
      for (const [teamId, users] of onlineUsers.entries()) {
        if (users.has(socket.user.id)) {
          users.delete(socket.user.id);
          const roomId = `team-${teamId}`;
          io.to(roomId).emit('online-users', Array.from(users));
        }
      }

      // Clear all typing indicators
      for (const [teamId] of typingUsers.entries()) {
        clearTyping(teamId, socket.user.id, io);
      }
    });
  });

  return io;
}

// Helper: clear typing indicator for a user in a team
function clearTyping(teamId, userId, io) {
  if (typingUsers.has(teamId)) {
    const teamTyping = typingUsers.get(teamId);
    if (teamTyping.has(userId)) {
      clearTimeout(teamTyping.get(userId));
      teamTyping.delete(userId);
    }
  }

  const roomId = `team-${teamId}`;
  io.to(roomId).emit('user-typing', {
    userId,
    isTyping: false
  });
}

module.exports = setupSocket;
