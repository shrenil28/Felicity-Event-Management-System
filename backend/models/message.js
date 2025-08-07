const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  teamID: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Team',
    required: true
  },
  senderID: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: ['text', 'file', 'link', 'system'],
    default: 'text'
  },
  content: {
    type: String,
    required: true,
    maxlength: 5000
  },
  fileUrl: {
    type: String  // URL for shared files/links
  },
  fileName: {
    type: String  // Original file name
  },
  readBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }]
}, { timestamps: true });

// Indexes for fast queries
messageSchema.index({ teamID: 1, createdAt: -1 });
messageSchema.index({ teamID: 1, readBy: 1 });

const Message = mongoose.model('Message', messageSchema);
module.exports = Message;
