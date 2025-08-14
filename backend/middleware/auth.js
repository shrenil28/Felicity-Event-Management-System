const jwt = require('jsonwebtoken');

// to verify if the user is logged in or NOT
const protect = async (req, res, next) => {
  let token = req.cookies.token;
  if(!token)    return res.status(401).json({ message: "Not authorized, no token" });
  try{
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;       // adds {id, role} to the request object so that we can directly access it in the controllers
    next(); 
  } 
  catch (error) {
    res.status(401).json({ message: "Token failed" });
  }
};

// Optional authentication - sets req.user if token exists, but doesn't fail if it doesn't
const optionalAuth = async (req, res, next) => {
  let token = req.cookies.token;
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = decoded;
    } catch (error) {
      // Token invalid, but we don't fail - just proceed without user
      req.user = null;
    }
  }
  next();
};

//  check for specific roles (RBAC ==> Role-Based Access Control)
const authorize = (...roles) => {
  return (req, res, next) => {
    if(!roles.includes(req.user.role)){
      return res.status(403).json({ 
        message: `Role ${req.user.role} is not authorized to access this route` 
      });
    }
    next();
  };
};

// exports for role-specific middleware
const verifyToken = protect;
const isParticipant = authorize('Participant');
const isOrganizer = authorize('Organizer');
const isAdmin = authorize('Admin');

module.exports = { protect, authorize, optionalAuth, verifyToken, isParticipant, isOrganizer, isAdmin };