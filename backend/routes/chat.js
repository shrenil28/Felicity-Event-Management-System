const express = require('express');
const chatRouter = express.Router();
const { handleGetMessages, handleGetUnreadCounts, handleUploadFile, upload } = require('../controllers/chat');
const { protect, authorize } = require('../middleware/auth');

// Get message history for a team
chatRouter.get('/:teamId/messages', protect, authorize('Participant'), handleGetMessages);

// Get unread counts for all user's teams
chatRouter.get('/unread', protect, authorize('Participant'), handleGetUnreadCounts);

// Upload a file for team chat
chatRouter.post('/:teamId/upload', protect, authorize('Participant'), upload.single('file'), handleUploadFile);

module.exports = chatRouter;
