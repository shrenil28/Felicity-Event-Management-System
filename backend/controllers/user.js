const User = require('../models/user.js');
const PasswordReset = require('../models/passwordReset.js');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

// User Signup (Public)
async function handleUserSignup(req, res){
    const { 
        firstName, lastName, email, password, role, 
        participantType, collegeName, contactNumber,
        organizerName, category, description, contactEmail 
    } = req.body;

    // Only Participants can use the public signup route 
    if (role && role !== 'Participant') {
        console.log("Attempted signup with restricted role:", role);
        return res.status(403).json({
            message: "Organizers and Admins cannot self-register. Please contact the Club Council."
        });
    }

    // Validate contact number is exactly 10 digits
    if (!contactNumber || !/^\d{10}$/.test(contactNumber)) {
        return res.status(400).json({ message: 'Contact number must be exactly 10 digits' });
    }

    try {
        const newUser = await User.create({
            firstName,
            lastName,
            email,
            password,
            role: 'Participant', // Default to Participant for public signup
            participantType,
            collegeName,
            contactNumber
        });
        console.log("User signed up successfully");
        
        // Generate JWT token and set cookie
        const token = jwt.sign({ id: newUser._id, role: newUser.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
        
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
        });
        
        return res.status(201).json({
            message: "Signup successful!",
            user: {
                id: newUser._id,
                firstName: newUser.firstName,
                lastName: newUser.lastName,
                email: newUser.email,
                role: newUser.role,
                participantType: newUser.participantType,
                collegeName: newUser.collegeName,
                contactNumber: newUser.contactNumber
            }
        });
    } 
    catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: "An account with this email already exists." });
        }
        if (error.name === 'ValidationError') {
            const messages = Object.values(error.errors).map(e => e.message);
            return res.status(400).json({ message: messages.join('. ') });
        }
        return res.status(500).json({ message: "Registration failed. Please try again." });
    }

}

// User Login (Public)
async function handleUserLogin(req, res){
    const { email, password } = req.body;
    try{
        const user = await User.findOne({ email })
            .select("+password")
            .populate('followedClubs', 'organizerName category contactEmail _id');
        if(!user || !(await bcrypt.compare(password, user.password))){
            return res.status(401).json({ message: "Invalid Email or Password" });
        }

        if(user.role === 'Organizer' && !user.isActive){
            return res.status(403).json({ message: "This account has been disabled by the Admin." });
        }
        
        // Generate JWT with mandatory ID and Role 
        const token = jwt.sign(
            { id: user._id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '7d' } // Supports session persistence 
        );
        // Set token in a cookie so it persists across restarts 
        res.cookie("token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
            maxAge: 7 * 24 * 60 * 60 * 1000
        });

        console.log("User logged in successfully");
        return res.status(200).json({
            message: "Login successful!",
            user: {
                id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                role: user.role,
                participantType: user.participantType,
                organizerName: user.organizerName,
                collegeName: user.collegeName,
                contactNumber: user.contactNumber,
                interests: user.interests,
                followedClubs: user.followedClubs
            }
        });
    } 
    catch(error){
        console.log("Login Error Detail:", error.errors ? error.errors : error.message); 
        //return res.render("login", { error: "An error occurred" });
        res.status(201).json({message : "Login UNsuccessful! Please try Again.."});
    }
}

// User Logout (Protected)
async function handleUserLogout(req, res) {
    res.clearCookie("token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    });
    return res.status(200).json({ message: "Logged out successfully" });
}

// Get user profile (Protected)
async function handleGetProfile(req, res){
    try{
        const user = await User.findById(req.user.id)
            .select("-password")
            .populate('followedClubs', 'organizerName category contactEmail _id');
        if(!user){
            return res.status(404).json({ error: "User not found" });
        }
        res.status(200).json(user);
    }
    catch(error){
        res.status(500).json({ error: "Failed to fetch profile information" });
    }
}

// Edit user profile (Protected)
async function handleEditProfile(req, res){
    try{
        const userId = req.user.id;
        const updates = req.body;
        
        // Get current user to check role
        const currentUser = await User.findById(userId);
        if(!currentUser){
            return res.status(404).json({ error: "User not found" });
        }

        // Define non-editable fields that should never be updated
        const protectedFields = ['email', 'password', 'role', '_id', 'createdAt', 'updatedAt'];
        
        // Role-specific non-editable fields
        if(currentUser.role === 'Participant') {
            protectedFields.push('participantType'); // IIIT/Non-IIIT cannot be changed
        }
        if(currentUser.role === 'Organizer') {
            protectedFields.push('isActive'); // Only admin can change this
        }
        
        // Remove protected fields from updates
        protectedFields.forEach(field => delete updates[field]);
        
        // Define editable fields by role
        const editableFields = {
            Participant: ['firstName', 'lastName', 'contactNumber', 'collegeName', 'interests', 'followedClubs'],
            Organizer: ['organizerName', 'category', 'description', 'contactEmail', 'contactNumber', 'discordWebhook']
        };
        
        // Filter updates to only allowed fields
        const allowedFields = editableFields[currentUser.role] || [];
        const filteredUpdates = {};
        
        Object.keys(updates).forEach(key => {
            if(allowedFields.includes(key)) {
                filteredUpdates[key] = updates[key];
            }
        });
        
        // Validate contact number is exactly 10 digits
        if(filteredUpdates.contactNumber && !/^\d{10}$/.test(filteredUpdates.contactNumber)) {
            return res.status(400).json({ error: 'Contact number must be exactly 10 digits' });
        }

        // Validate interests format for participants
        if(currentUser.role === 'Participant' && filteredUpdates.interests) {
            if(!Array.isArray(filteredUpdates.interests)){
                return res.status(400).json({ error: "Interests must be an array" });
            }
        }
        
        // Validate followedClubs format
        if(filteredUpdates.followedClubs) {
            if(!Array.isArray(filteredUpdates.followedClubs)){
                return res.status(400).json({ error: "Followed clubs must be an array" });
            }
        }
        
        // Perform update
        const user = await User.findByIdAndUpdate(
            userId, 
            filteredUpdates, 
            { new: true, runValidators: true }
        ).select("-password");
        
        res.status(200).json({ 
            message: "Profile updated successfully", 
            user,
            updatedFields: Object.keys(filteredUpdates)
        });
    }
    catch(error){
        if (error.name === 'ValidationError') {
            const messages = Object.values(error.errors).map(e => e.message);
            return res.status(400).json({ error: messages.join('. ') });
        }
        res.status(500).json({ error: "Failed to update profile information" });
    }
}

// Follow a club (Participant)
async function handleFollowClub(req, res) {
    const { clubId } = req.body;
    const userId = req.user.id;         // From protect middleware

    try{
        // Verify the target is actually an Organizer
        const club = await User.findOne({ _id: clubId, role: 'Organizer' });
        if (!club) return res.status(404).json({ error: "Club not found" });

        // Add clubId to user's followedClubs array if not already there
        await User.findByIdAndUpdate(userId, {
            $addToSet: { followedClubs: clubId }
        });

        return res.status(200).json({ message: `Successfully followed ${club.organizerName}` });
    } 
    catch(error){
        return res.status(500).json({ error: "Failed to follow club" });
    }
}

// Unfollow a club (Participant)
async function handleUnfollowClub(req, res) {
    const { clubId } = req.body;
    const userId = req.user.id;

    try {
        // Remove clubId from the followedClubs array
        await User.findByIdAndUpdate(userId, {
            $pull: { followedClubs: clubId }
        });

        return res.status(200).json({ message: "Successfully unfollowed the club" });
    } 
    catch(error){
        return res.status(500).json({ error: "Failed to unfollow club" });
    }
}

// Get all organizers (Public)
async function handleGetAllOrganizers(req,res){
    try{
        const organizers = await User.find({ role: 'Organizer',isActive : true })
            .select('organizerName category description contactEmail');
        res.status(200).json(organizers);
    }
    catch(error){
        return res.status(500).json({ error: "Failed to fetch organizers" });
    }
}

// Get organizer details by ID for participant view
async function handleGetOrganizerById(req, res) {
    const { id } = req.params;
    
    try {
        const organizer = await User.findOne({ 
            _id: id, 
            role: 'Organizer', 
            isActive: true 
        }).select('organizerName category description contactEmail contactNumber');
        
        if(!organizer) {
            return res.status(404).json({ error: "Organizer not found or inactive" });
        }
        
        // Get follower count
        const followerCount = await User.countDocuments({ 
            followedClubs: id 
        });
        
        // Check if current user follows this organizer
        let isFollowing = false;
        if(req.user) {
            const currentUser = await User.findById(req.user.id);
            isFollowing = currentUser?.followedClubs?.includes(id) || false;
        }
        
        res.status(200).json({
            organizer,
            followerCount,
            isFollowing
        });
    }
    catch(error) {
        return res.status(500).json({ error: "Failed to fetch organizer details" });
    }
}

// Change user password with old password verification
async function handleChangePassword(req, res) {
    const { oldPassword, newPassword, confirmPassword } = req.body;
    const userId = req.user.id;
    
    try {
        // Get user to check role
        const user = await User.findById(userId).select("+password");
        if(!user) {
            return res.status(404).json({ error: "User not found" });
        }

        // Organizers must request password reset through admin approval
        if(user.role === 'Organizer') {
            return res.status(403).json({ 
                error: "Organizers cannot change password directly. Please submit a password reset request for admin approval." 
            });
        }

        // Validate input
        if(!oldPassword || !newPassword || !confirmPassword) {
            return res.status(400).json({ error: "All password fields are required" });
        }
        
        // Check if new passwords match
        if(newPassword !== confirmPassword) {
            return res.status(400).json({ error: "New passwords do not match" });
        }
        
        // Validate new password strength
        if(newPassword.length < 6) {
            return res.status(400).json({ error: "New password must be at least 6 characters long" });
        }
        
        // Check if new password is different from old
        if(oldPassword === newPassword) {
            return res.status(400).json({ error: "New password must be different from old password" });
        }
        
        // Verify old password
        const isValidPassword = await bcrypt.compare(oldPassword, user.password);
        if(!isValidPassword) {
            return res.status(401).json({ error: "Current password is incorrect" });
        }
        
        // Update password (pre-save hook will hash it)
        user.password = newPassword;
        await user.save();
        
        res.status(200).json({ 
            message: "Password changed successfully. Please login with your new password." 
        });
    }
    catch(error) {
        res.status(500).json({ error: "Failed to change password" });
    }
}

// Request password reset (for users who forgot password)
async function handleRequestPasswordReset(req, res) {
    const { reason } = req.body;
    const userId = req.user.id;
    
    try {
        // Check if user already has a pending request
        const existingRequest = await PasswordReset.findOne({ 
            userID: userId, 
            status: 'Pending' 
        });
        
        if(existingRequest) {
            return res.status(400).json({ 
                error: "You already have a pending password reset request. Please wait for admin approval." 
            });
        }
        
        // Create new password reset request
        const resetRequest = await PasswordReset.create({
            userID: userId,
            reason: reason || 'Forgot password'
        });
        
        res.status(201).json({
            message: "Password reset request submitted successfully. Admin will review and process your request.",
            requestId: resetRequest._id
        });
    }
    catch(error) {
        res.status(500).json({ error: "Failed to submit password reset request" });
    }
}

// Get password reset history for current user
async function handleGetPasswordResetStatus(req, res) {
    const userId = req.user.id;
    
    try {
        // Return ALL requests for this user (full history), sorted newest first
        const resetRequests = await PasswordReset.find({ userID: userId })
            .sort({ createdAt: -1 })
            .select('status reason adminNote createdAt processedAt');
        
        if (!resetRequests || resetRequests.length === 0) {
            return res.status(200).json({ 
                hasRequest: false,
                history: [],
                message: "No password reset requests found"
            });
        }
        
        // Check if there's a pending request
        const pendingRequest = resetRequests.find(r => r.status === 'Pending');
        
        res.status(200).json({
            hasRequest: true,
            hasPending: !!pendingRequest,
            latest: {
                status: resetRequests[0].status,
                reason: resetRequests[0].reason,
                adminNote: resetRequests[0].adminNote,
                submittedAt: resetRequests[0].createdAt,
                processedAt: resetRequests[0].processedAt
            },
            history: resetRequests.map(r => ({
                _id: r._id,
                status: r.status,
                reason: r.reason,
                adminNote: r.adminNote,
                submittedAt: r.createdAt,
                processedAt: r.processedAt
            }))
        });
    }
    catch(error) {
        res.status(500).json({ error: "Failed to fetch password reset status" });
    }
}

module.exports = { handleGetAllOrganizers, handleGetOrganizerById, handleUserSignup, handleUserLogin, handleUserLogout , handleGetProfile, handleEditProfile, handleFollowClub, handleUnfollowClub, handleChangePassword, handleRequestPasswordReset, handleGetPasswordResetStatus };