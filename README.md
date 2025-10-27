# Felicity Event Management System

A comprehensive full-stack event management platform designed for college festivals and campus events. Built with a modern React frontend and Express.js backend, featuring role-based access control for Admins, Organizers, and Participants — covering the complete event lifecycle from creation to feedback.

---

## Features

### Core Platform
- **Role-Based Access Control** — Three distinct roles (Admin, Organizer, Participant) with granular permissions
- **Event Lifecycle Management** — Full event CRUD with automatic status transitions (Draft → Published → Ongoing → Closed)
- **Real-Time Notifications** — Email notifications for registrations, team invites, and password resets

### Team & Collaboration
- **Hackathon Team Registration** — Create/join teams with invite codes, automatic size enforcement, and deadline validation
- **Real-Time Team Chat** — Socket.IO powered private chat rooms with file sharing, typing indicators, and online presence
- **Invite Link System** — Shareable invite codes with preview pages for team joining

### Attendance & Ticketing
- **QR Code Ticketing** — Server-generated QR codes embedded in confirmation emails
- **Multi-Mode Scanning** — Live camera scanning, file upload scanning, and manual override for attendance
- **Live Attendance Dashboard** — Real-time check-in counts, attendance rate, and per-participant tracking

### Feedback & Analytics
- **Anonymous Feedback** — Architecturally anonymous feedback system with aggregated analytics
- **Event Analytics** — Registration trends, attendance rates, and feedback distributions
- **Organizer Dashboard** — Centralized event management with registration and analytics views

### Admin Features
- **Organizer Account Management** — Admin-controlled organizer account creation
- **Password Reset Workflow** — Request-and-approve password reset pipeline
- **Platform Statistics** — System-wide metrics and user management

---

## Tech Stack

### Backend
| Technology | Purpose |
|---|---|
| Express.js 5 | REST API framework with native async error handling |
| MongoDB + Mongoose | Database with schema validation and middleware hooks |
| Socket.IO | Real-time bidirectional communication for team chat |
| JWT + httpOnly Cookies | Stateless authentication with XSS protection |
| bcrypt | Adaptive password hashing |
| Nodemailer | Email delivery for tickets, invites, and resets |
| QRCode | Server-side QR code generation |
| Multer | File upload handling for chat attachments |

### Frontend
| Technology | Purpose |
|---|---|
| React 18 | UI library with concurrent rendering |
| React Router v7 | Client-side routing with protected routes |
| Vite | Fast dev server and build tool |
| Socket.IO Client | Real-time chat integration |
| Fuse.js | Client-side fuzzy search |
| html5-qrcode | Browser-based QR code scanning |

### Design
- Custom CSS design system with CSS variables
- No external UI framework — fully handcrafted responsive layouts
- Dark mode support and modern aesthetic

---

## Architecture

```
├── backend/
│   ├── server.js              # Express app, DB connection, Socket.IO, scheduled tasks
│   ├── socket.js              # Real-time chat server (rooms, presence, typing)
│   ├── seedAdmin.js           # Admin account seeding script
│   ├── controllers/           # Business logic layer
│   │   ├── user.js            # Authentication, profiles, follows
│   │   ├── event.js           # Event CRUD, search, trending, analytics
│   │   ├── registration.js    # Event registration and team management
│   │   ├── team.js            # Team creation, joining, invite links
│   │   ├── attendance.js      # QR scanning, manual override, dashboard
│   │   ├── feedback.js        # Anonymous feedback and aggregation
│   │   ├── chat.js            # Message history, file sharing
│   │   └── admin.js           # User management, password resets
│   ├── models/                # Mongoose schemas
│   ├── routes/                # Express routers
│   ├── middleware/
│   │   └── auth.js            # JWT verification, role guards
│   └── utils/
│       ├── email.js           # Email templates and transport
│       ├── ticket.js          # QR generation and ticket dispatch
│       └── discord.js         # Webhook integration
│
└── frontend/
    ├── src/
    │   ├── context/
    │   │   └── AuthContext.jsx    # Global auth state management
    │   ├── components/
    │   │   ├── Navbar.jsx         # Responsive navigation with role-aware links
    │   │   ├── ProtectedRoute.jsx # Route guards
    │   │   └── UserOnboarding.jsx # First-login setup wizard
    │   ├── pages/                 # All page components
    │   ├── styles/                # Component-specific CSS modules
    │   └── utils/
    │       ├── api.js             # Axios instance and API functions
    │       └── socket.js          # Socket.IO client singleton
    └── public/
```

---

## Getting Started

### Prerequisites
- Node.js v18+
- MongoDB (local instance or Atlas connection string)

### Installation

```bash
# Clone the repository
git clone https://github.com/shrenil28/Felicity-Event-Management-System.git
cd Felicity-Event-Management-System

# Backend setup
cd backend
npm install
cp .env.example .env    # Configure environment variables
npm run dev

# Frontend setup (in a new terminal)
cd frontend
npm install
cp .env.example .env    # Set VITE_API_URL
npm run dev
```

### Environment Variables

**Backend** (`backend/.env`):
```env
PORT=8000
MONGO_URI=mongodb://localhost:27017/felicity
JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:5173
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
NODE_ENV=development
```

**Frontend** (`frontend/.env`):
```env
VITE_API_URL=http://localhost:8000
```

### Seed Admin Account
```bash
cd backend
node seedAdmin.js
```

---

## API Routes

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/user/register` | Public | Register new account |
| POST | `/user/login` | Public | Login with JWT cookie |
| POST | `/user/logout` | Any | Clear auth cookie |
| GET | `/user/profile` | Any | Get current user profile |
| GET | `/event/search` | Public | Search events |
| GET | `/event/trending` | Public | Get trending events |
| POST | `/event/create` | Organizer | Create new event |
| PUT | `/event/:id` | Organizer | Update event |
| POST | `/event/:id/register` | Participant | Register for event |
| GET | `/event/:id/attendance` | Organizer | Attendance dashboard |
| POST | `/attendance/scan` | Organizer | Scan QR code |
| POST | `/feedback` | Participant | Submit feedback |
| GET | `/feedback/event/:id` | Organizer | Get feedback analytics |
| POST | `/team/create` | Participant | Create team |
| POST | `/team/join` | Participant | Join team |
| GET | `/chat/:teamId/messages` | Member | Get chat history |
| POST | `/admin/organizers` | Admin | Create organizer |
| GET | `/admin/stats` | Admin | Platform statistics |

---

## License

MIT
