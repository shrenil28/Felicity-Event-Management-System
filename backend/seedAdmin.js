const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const User = require('./models/user'); // Ensure the path to your model is correct
require('dotenv').config();

const seedAdmin = async () => {
  try {
    // 1. Connect to MongoDB Atlas 
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB for Admin seeding...");

    // 2. Define Admin Credentials 
    const adminEmail = "admin@felicity.iiit.ac.in";
    const adminPassword = "SuperSecureAdminPassword123"; // Change this for production

    // 3. Check if Admin already exists
    const existingAdmin = await User.findOne({ role: 'Admin' });
    if (existingAdmin) {
      console.log("Admin account already exists. Skipping seed.");
      process.exit();
    }

    // 4. Create the Admin User
    // Note: The password will be hashed by your User model's pre-save hook
    const admin = new User({
      email: adminEmail,
      password: adminPassword,
      role: 'Admin',
      firstName: 'System',
      lastName: 'Administrator'
    });

    await admin.save();
    console.log("Admin account provisioned successfully!");
    console.log(`Email: ${adminEmail}`);
    
    process.exit();
  } 
  catch (error) {
    console.error("Error seeding Admin:", error.message);
    process.exit(1);
  }
};

seedAdmin();