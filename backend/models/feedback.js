const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema({
  eventID: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Event',
    required: true
  },
  participantID: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  comment: {
    type: String,
    default: '',
    maxlength: 2000
  }
}, { timestamps: true });

// One feedback per participant per event
feedbackSchema.index({ eventID: 1, participantID: 1 }, { unique: true });
// Fast aggregation queries
feedbackSchema.index({ eventID: 1, rating: 1 });

const Feedback = mongoose.model('Feedback', feedbackSchema);

module.exports = Feedback;
