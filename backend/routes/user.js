const { Router } = require("express");
const userRouter = Router();
const { handleUserSignup, handleUserLogin , handleUserLogout , handleGetProfile, handleEditProfile , handleFollowClub , handleUnfollowClub , handleGetAllOrganizers, handleGetOrganizerById, handleChangePassword, handleRequestPasswordReset, handleGetPasswordResetStatus} = require('../controllers/user.js');
const { protect , authorize } = require("../middleware/auth.js");
const { handleGetMyRegistrations, handleCancelRegistration } = require("../controllers/registration.js");

userRouter.get("/signup", (req, res) => {
    res.send("User Signup Route : ");
});

userRouter.get("/login", (req, res) => {
    res.send("User Login Route : ");
});

// Public route to get all organizers
userRouter.get('/organizers', handleGetAllOrganizers); 

// Public route to get organizer by ID
userRouter.get('/organizers/:id', handleGetOrganizerById);

userRouter.post("/signup", handleUserSignup);

userRouter.post("/register", handleUserSignup); // Alias for signup

userRouter.post("/login", handleUserLogin);

userRouter.get('/my-registrations', protect , authorize('Participant'),handleGetMyRegistrations);

userRouter.post('/logout', protect, handleUserLogout);

userRouter.get('/profile',protect,handleGetProfile);

userRouter.put('/edit-profile', protect, handleEditProfile);

userRouter.post('/profile/edit', protect, handleEditProfile); // Backward compatibility

// Password change route
userRouter.post('/change-password', protect, handleChangePassword);

// Request password reset (for forgot password)
userRouter.post('/request-password-reset', protect, handleRequestPasswordReset);

// Get password reset status
userRouter.get('/password-reset-status', protect, handleGetPasswordResetStatus);

userRouter.post('/follow-club', protect, authorize('Participant'), handleFollowClub);

userRouter.post('/unfollow-club', protect, authorize('Participant'), handleUnfollowClub);

userRouter.delete('/cancel-registration/:registrationId', protect, authorize('Participant'), handleCancelRegistration);

module.exports = userRouter;