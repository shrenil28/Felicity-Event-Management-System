const mongoose = require("mongoose");
const bcrypt = require('bcrypt');


const userSchema = new mongoose.Schema({
  // shared fields
  email: { 
    type: String, 
    required: true, 
    unique: true, 
    lowercase: true,
    validate: {
        validator: function(v) {
        //  if the user is a Participant AND an IIIT student then check the domain
        if(this.role === 'Participant' && this.participantType === 'IIIT'){
            return ((v.endsWith('@students.iiit.ac.in') || (v.endsWith('@research.iiit.ac.in')))); 
        }
        return true; // Organizers and Non-IIIT participants pass through
        },
        message: props => `${props.value} is not a valid IIIT email ID!`
    }
  },
  password: { 
    type: String, 
    required: true,
    select: false   // Ensures password is not returned in queries by default
  },
  role: { 
    type: String, 
    enum: ['Participant', 'Organizer', 'Admin'], 
    required: true 
  },

  // participant fields
  firstName: { type: String },
  lastName: { type: String },
  participantType: { type: String, enum: ['IIIT', 'Non-IIIT'] },
  interests: [String], // Areas of Interest
  followedClubs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // References Organizer IDs

  // organizer fields
  organizerName: { type: String },
  category: { type: String }, // Ex:- Cultural, Technical
  description: { type: String },
  contactEmail: { type: String },
  discordWebhook: { type: String }, // For auto-posts
  isActive: { 
    type: Boolean, 
    default: true 
  },

  // shared profile fields
  contactNumber: { 
    type: String,
    validate: {
      validator: function(v) {
        // Only validate if value is provided (required check is in pre-validate)
        if (!v) return true;
        return /^\d{10}$/.test(v);
      },
      message: 'Contact number must be exactly 10 digits'
    }
  },
  collegeName: { type: String } // IIIT Hyderabad or others 
}, 
{ timestamps: true });

// (Runs before the schema validation and before saving to DB)
userSchema.pre("validate", function() {
    const user = this;
    if(user.role === 'Participant') {
      if(!user.firstName) this.invalidate('firstName', 'First name is required for Participants');
      if(!user.participantType) this.invalidate('participantType', 'Participant type is required');
      if(!user.lastName) this.invalidate('lastName', 'Last name is required for Participants');
      if(!user.collegeName) this.invalidate('collegeName', 'College name is required for Participants');
      if(!user.contactNumber) this.invalidate('contactNumber', 'Contact number is required for Participants');
    }
    if(user.role === 'Organizer') {
      if(!user.organizerName) this.invalidate('organizerName', 'Organizer name is required');
      if(!user.category) this.invalidate('category', 'Category is required for Organizers');
      if(!user.description) this.invalidate('description', 'Description is required for Organizers');
      if(!user.contactEmail) this.invalidate('contactEmail', 'Contact email is required for Organizers');
    }

});

// To hash the password before saving
// (Runs after the schema validation and before saving to DB) 
userSchema.pre("save" , async function(){
    const user = this;
    if(user.isModified("password")){
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash(user.password, salt);    // hash passord using the salt
      user.password = hash;
    }
});

const User = mongoose.model('User', userSchema);

module.exports = User;