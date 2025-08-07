const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema({
  teamName: { 
    type: String, 
    required: true 
  },
  eventID: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Event', 
    required: true 
  },
  teamLeaderID: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  maxTeamSize: { 
    type: Number, 
    required: true 
  },
  inviteCode: { 
    type: String, 
    required: true, 
    unique: true,
    uppercase: true 
  },
  members: [{
    userID: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'User', 
      required: true 
    },
    status: { 
      type: String, 
      enum: ['accepted'], 
      default: 'accepted' 
    },
    joinedAt: { 
      type: Date, 
      default: Date.now 
    }
  }],
  status: { 
    type: String, 
    enum: ['Incomplete', 'Complete'], 
    default: 'Incomplete' 
  }
}, { timestamps: true });

// Index for faster lookups
teamSchema.index({ eventID: 1 });
// inviteCode index is created automatically by unique: true
teamSchema.index({ teamLeaderID: 1 });

// Virtual to check if team is full
teamSchema.virtual('isFull').get(function() {
  return this.members.length >= this.maxTeamSize;
});

// Method to check if team is complete
teamSchema.methods.checkCompletion = function() {
  if (this.members.length === this.maxTeamSize && this.status === 'Incomplete') {
    this.status = 'Complete';
    return true;
  }
  return false;
};

const Team = mongoose.model('Team', teamSchema);
module.exports = Team;
