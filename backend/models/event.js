const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  // Core Attributes 
  name: { type: String, required: true },
  description: { type: String, required: true },
  eventType: { 
    type: String, 
    enum: ['Normal', 'Merchandise'], 
    required: true 
  },
  organizerID: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  status: { 
    type: String, 
    enum: ['Draft', 'Published', 'Ongoing', 'Closed'], 
    default: 'Draft' 
  },
  eligibility: { type: String, enum: ['IIIT', 'Non-IIIT', 'All'], required: true },
  registrationDeadline: { type: Date, required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  registrationLimit: { type: Number }, // For Normal events or total Merch sales
  
  // Normal Event Specifics: Dynamic Form Builder
  // Stores an array of field definitions
  customForm: [{
    label: String,
    fieldType: { 
      type: String, 
      enum: ['text', 'number', 'dropdown', 'checkbox', 'file'] 
    },
    required: { type: Boolean, default: false },
    options: [String] // Only used if fieldType is 'dropdown'
  }],
  registrationFee: { type: Number, default: 0 },
  tags: [String],

  // Team-Based Registration (for Hackathons, etc.)
  isTeamBased: { type: Boolean, default: false },
  minTeamSize: { type: Number, default: 1 },
  maxTeamSize: { type: Number, default: 1 },

  // Merchandise Specifics
  merchandiseDetails: {
    items: [{
      itemName: { type: String, required: true },
      color: { type: String },
      quantity: { type: Number, required: true },
      size: { type: String },
      pricePerPiece: { type: Number, required: true },
      purchaseLimitPerUser: { type: Number, default: 0 } // 0 means no limit
    }]
  }
}, { timestamps: true });

const Event = mongoose.model('Event', eventSchema);
module.exports = Event;