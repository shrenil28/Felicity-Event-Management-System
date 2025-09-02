const Message = require('../models/message');
const Team = require('../models/team');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');

// Multer config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '..', 'uploads')),
  filename: (req, file, cb) => {
    const uniqueName = crypto.randomBytes(12).toString('hex') + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp|pdf|doc|docx|xls|xlsx|ppt|pptx|txt|zip|rar|csv|svg/;
    const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
    if (allowed.test(ext)) {
      cb(null, true);
    } else {
      cb(new Error('File type not allowed'));
    }
  }
});

// Get message history for a team (with pagination)
async function handleGetMessages(req, res) {
  const { teamId } = req.params;
  const userId = req.user.id;
  const { before, limit = 50 } = req.query;

  try {
    // Verify user is a member of the team
    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    const isMember = team.members.some(
      m => m.userID.toString() === userId
    );
    if (!isMember) {
      return res.status(403).json({ error: 'You are not a member of this team' });
    }

    // Build query with cursor-based pagination
    const query = { teamID: teamId };
    if (before) {
      query.createdAt = { $lt: new Date(before) };
    }

    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(Math.min(parseInt(limit), 100))
      .populate('senderID', 'firstName lastName email')
      .lean();

    // Return in chronological order
    messages.reverse();

    const hasMore = messages.length === Math.min(parseInt(limit), 100);

    res.status(200).json({
      messages,
      hasMore,
      teamName: team.teamName
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load messages' });
  }
}

// Get unread message counts for all user's teams
async function handleGetUnreadCounts(req, res) {
  const userId = req.user.id;

  try {
    // Find all teams the user is in
    const teams = await Team.find({ 'members.userID': userId }).select('_id teamName');

    const unreadCounts = {};
    for (const team of teams) {
      const count = await Message.countDocuments({
        teamID: team._id,
        readBy: { $ne: userId },
        senderID: { $ne: userId }
      });
      if (count > 0) {
        unreadCounts[team._id] = count;
      }
    }

    res.status(200).json({ unreadCounts });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get unread counts' });
  }
}

// Upload a file for team chat
async function handleUploadFile(req, res) {
  const { teamId } = req.params;
  const userId = req.user.id;

  try {
    // Verify membership
    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ error: 'Team not found' });

    const isMember = team.members.some(m => m.userID.toString() === userId);
    if (!isMember) return res.status(403).json({ error: 'You are not a member of this team' });

    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const fileUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
    const fileName = req.file.originalname;

    res.status(200).json({ fileUrl, fileName });
  } catch (err) {
    res.status(500).json({ error: 'Failed to upload file' });
  }
}

module.exports = { handleGetMessages, handleGetUnreadCounts, handleUploadFile, upload };
