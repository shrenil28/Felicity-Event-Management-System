const mongoose = require('mongoose');

// Attendance Schema to track event attendance with QR code scanning and manual overrides
const attendanceSchema = new mongoose.Schema({
  eventID: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Event',
    required: true
  },
  registrationID: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Registration',
    required: true
  },
  participantID: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  ticketID: {
    type: String,
    required: true
  },
  scannedAt: {
    type: Date,
    default: Date.now
  },
  scannedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  method: {
    type: String,
    enum: ['qr-scan', 'file-upload', 'manual-override'],
    default: 'qr-scan'
  },
  // Audit log for manual overrides
  overrideReason: {
    type: String,
    default: null
  },
  notes: {
    type: String,
    default: null
  }
}, { timestamps: true });

// Prevent duplicate attendance records for the same registration
attendanceSchema.index({ registrationID: 1 }, { unique: true });
// Fast lookup for event-level attendance queries
attendanceSchema.index({ eventID: 1, scannedAt: -1 });

const Attendance = mongoose.model('Attendance', attendanceSchema);

module.exports = Attendance;
