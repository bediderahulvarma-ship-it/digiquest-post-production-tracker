# DigiQuest Studio — Post-Production Delivery & Sign-off Tracker

### Conformance Checklists, Automated Milestones, and Distributor Sign-off Portal

This repository contains the complete codebase for the **DigiQuest Studio Post-Production Delivery Checklist & Sign-off Tracker**, built from scratch as a professional full-stack project.

The system replaces manual spreadsheets, emails, and chats with a centralized pipeline database. It ensures that no media delivery task is missed, tracks official approvals, manages versioned deliverable assets, and logs detailed activity audit trials for security.

---

## 🚀 Key Features

1. **Pipeline Dashboard**: Live dashboard featuring overall project status aggregates, interactive project cards, dynamic search box filter, and status dropdown.
2. **Analytics & Reports Panel**: Integrates Chart.js visualizations for pipeline status distributions, monthly delivery trends, and checklist task completion rates.
3. **Delivery Checklist Tracker**: Five-point checklist (Colour Grading, Audio Mix, Subtitles, Format Conversion, and Client Sign-off) with interactive toggle switches.
4. **Metadata Settings Panel**: In-line forms to edit titles, client names, and producer scope notes.
5. **Activity Log Timeline**: Tracks who did what and when, saving detailed history events for audit trials.
6. **Deliverable Asset Versioning**: Allows uploading master release assets (MOV, MP4, WAV, PDF, SRT) with automatic version auto-incrementing and secure downloader endpoints.
7. **Client Review History**: Logs official approval and revision requests submitted by client coordinators, including digital signature rendering.

---

## 🏛️ Architecture & Tech Stack

The application uses a decoupled client-server architecture with modular, REST-compliant components:

- **Frontend SPA**: React.js SPA initialized with Vite, styled with vanilla CSS variables for a dark-mode neon theme, and powered by `chart.js` + `react-chartjs-2` for reporting.
- **Backend API**: Node.js & Express.js. Structured following the Model-View-Controller (MVC) design pattern.
- **Database Engine**: SQLite (`sqlite3` package programmatically, requiring no global OS setup). Enforces foreign key constraint cascades.

```text
post production ANTI/
├── backend/
│   ├── database/db.js                  # Database connection, schemas, and seeding
│   ├── controllers/                    # Express business rule controllers
│   ├── models/                         # SQLite DB CRUD queries (Promise-wrapped)
│   │   ├── projectModel.js
│   │   ├── customerModel.js
│   │   └── auditLogModel.js
│   ├── routes/                         # Express Router endpoints
│   ├── middleware/                     # Input validation and global error handling
│   ├── server.js                       # Express main listener
│   └── verify.js                       # SQLite db verification script
│
└── frontend/
    ├── src/
    │   ├── components/                 # Reusable UI (Layout, Card, Chart, Timeline)
    │   ├── pages/                      # Dashboard, ProjectDetails, ClientDirectory
    │   ├── services/api.js             # API Fetch client wrapper
    │   ├── styles/                     # Vanilla CSS stylesheets (Variables, Page layout)
    │   ├── App.jsx                     # State-based SPA Router
    │   └── main.jsx                    # React compiler entry
    └── vite.config.js
```

---

## 🔒 Implemented Business Rules

1. **Prerequisite Sign-off Guard**: Client Sign-off can **only** be checked if the four delivery checklist items (Colour Grading, Audio Mix, Subtitles, and Format Conversion) are marked complete. If any task is pending, sign-off is blocked, and an error notification is shown.
2. **Status Auto-Transitions**:
   - `Pending`: Default status when one or more delivery tasks are incomplete.
   - `Ready For Review`: Automatically triggers when all four core delivery tasks are checked, but Client Sign-off is pending.
   - `Approved`: Automatically triggers when all four delivery tasks are checked **AND** Client Sign-off is completed.
3. **Cascade Rollback**: If a project is signed off (`Approved`) and a producer sets a core checklist task back to incomplete (e.g. Colour Grading), the backend automatically invalidates the Client Sign-off (reverts it to 0), transitions the status back to `Pending`, displays a toast warning, and registers the rollback in the history audit logs.
4. **Auto-Client Registration**: When creating a project with a new customer name, the backend automatically creates a placeholder contact record in the `customers` database, preventing foreign key check failures.
5. **Detailed Logs Trace**: Every change generates an action description logged into the database.

---

## 🔌 API Endpoint Documentation

All endpoints (except login) require a JSON Web Token (JWT) passed in the `Authorization` header in the format `Bearer <token>`.

### Authentication & Users
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/users/login` | Public | Authenticates credentials and returns a JWT token. |
| `GET` | `/api/users/me` | Logged In | Returns profile information of the current logged-in user. |
| `POST` | `/api/users/create-client` | Admin | Registers a new client coordinator login account. |

### Projects & Checklists
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/projects` | Logged In | Lists projects. Clients see their own; Admins see all. |
| `GET` | `/api/projects/:id` | Logged In | Fetches metadata, audit logs, and reviews for a single project. |
| `POST` | `/api/projects` | Admin | Creates a new project profile. |
| `PUT` | `/api/projects/:id` | Admin | Updates project metadata (title, client name, notes, deadline). |
| `PATCH` | `/api/projects/:id/status` | Admin | Toggles checklist items. Triggers auto-transition & rollback rules. |
| `DELETE` | `/api/projects/:id` | Admin | Deletes project and cascades deletes through associated logs. |

### Review Workflows & Deliverables
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/projects/:id/approve` | Client | Signs off a project. Requires ratings, feedback, and digital signature. |
| `POST` | `/api/projects/:id/reject` | Client | Submits a revision request. Reverts checklist and adds timeline entry. |
| `GET` | `/api/projects/:id/deliverables` | Logged In | Lists all uploaded master deliverable files and version history. |
| `POST` | `/api/projects/:id/deliverables` | Admin | Uploads a new deliverable (MOV, MP4, WAV, PDF, SRT). Auto-versions. |
| `GET` | `/api/projects/:id/deliverables/:deliverableId/download` | Logged In | Securely downloads a specific version of a master release. |
| `GET` | `/api/projects/:id/deliverables/download-all` | Logged In | Compiles all latest versions of deliverables into a single ZIP archive. |

### Timeline Comments
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/comments` | Logged In | Gets collaboration timeline comments (query parameter `projectId`). |
| `POST` | `/api/comments` | Logged In | Posts a comment, threaded reply, or client revision feedback. |

### Customer Directory
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/customers` | Admin | Lists all registered customer studios. |
| `POST` | `/api/customers` | Admin | Registers a new customer studio profile contact card. |

### Stats & Analytics Reports
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard/summary` | Logged In | Returns summary stats (counts of total, pending, and signed off projects). |
| `GET` | `/api/dashboard/activity-feed` | Logged In | Returns a chronological activity feed of global database logs. |
| `GET` | `/api/reports/summary` | Logged In | Returns charts data (monthly deliverables, status distribution, etc.). |
| `GET` | `/api/notifications` | Logged In | Lists inbox notifications for the user. |
| `PATCH` | `/api/notifications/:id/read` | Logged In | Marks a single notification as read. |
| `POST` | `/api/notifications/read-all` | Logged In | Marks all active notifications as read. |
| `DELETE` | `/api/notifications/:id` | Logged In | Deletes notification. |

---

## 🛠️ Installation & Setup

### Prerequisites
- Node.js (version 18 or above recommended)
- npm (Node Package Manager)

### Step 1: Backend Setup
1. Open a terminal and navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Run the database verification & seeding script to create database structure and pre-seed mock projects:
   ```bash
   node verify.js
   ```
4. Start the backend development server:
   ```bash
   npm run dev
   ```
   *The server runs locally at: `http://localhost:5000/`*

### Step 2: Frontend Setup
1. Open a second terminal and navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Run the Vite client:
   ```bash
   npm run dev
   ```
   *The React client is hosted at: `http://localhost:5173/`*

---

## 📸 Screenshots

*(Add screenshots here to visually showcase the interface design)*

### 1. Dashboard Overview
![Dashboard Overview Placeholder](https://via.placeholder.com/800x450.png?text=DigiQuest+Post-Production+Dashboard)

### 2. Project Checklist Details & Timeline
![Project Details Placeholder](https://via.placeholder.com/800x450.png?text=DigiQuest+Project+Checklist+%26+Timelines)
