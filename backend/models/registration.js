const mongoose = require('mongoose');

const registrationSchema = new mongoose.Schema({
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
  formData: { 
    type: Map, 
    of: mongoose.Schema.Types.Mixed 
  },
  registrationDate: { 
    type: Date, 
    default: Date.now 
  },
  status: { 
    type: String, 
    enum: ['Confirmed', 'Cancelled', 'Pending', 'Rejected'], 
    default: 'Confirmed' 
  },
  teamName: {
    type: String,
    default: null
  },
  teamID: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Team',
    default: null
  },
  isTeamLeader: {
    type: Boolean,
    default: false
  },
  ticketID: {
    type: String,
    unique: true,
    sparse: true
  },
  attended: {
    type: Boolean,
    default: false
  }
}, { timestamps: true });

registrationSchema.index({ eventID: 1, participantID: 1 }, { unique: true });

// Auto-generate unique ticket ID on registration creation
registrationSchema.pre('save', async function(){
    if(this.isNew && !this.ticketID) {
        const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const random = Math.random().toString(36).substring(2, 7).toUpperCase();
        this.ticketID = `TICK-${timestamp}-${random}`;
    }
});

const Registration = mongoose.model('Registration', registrationSchema);

module.exports = Registration;