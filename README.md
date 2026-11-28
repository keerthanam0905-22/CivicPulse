# CivicPulse — Intelligent Civic Complaint Management Platform

CivicPulse is an enterprise-grade civic complaint triage, tracking, and geospatial governance platform built for municipal corporations and smart cities.

---

## 🏛️ System Architecture

```
e:\Hackathon\
├── backend/                  # FastAPI Application
│   ├── database.py           # SQLite connection with thread-safe session pool
│   ├── models.py             # SQLAlchemy ORM (Users, Complaints, Departments, Updates)
│   ├── schemas.py            # Pydantic v2 schemas with validation
│   ├── auth.py               # JWT (HS256) auth & bcrypt password hashing
│   ├── seed.py               # Realistic dataset: 5 departments, 14 users, 34+ complaints
│   ├── routers/
│   │   ├── auth.py           # Registration, login, profile (/auth)
│   │   ├── complaints.py     # CRUD, Haversine duplicate detection, image uploads (/complaints)
│   │   ├── users.py          # RBAC, personnel directory, department allocation (/users)
│   │   └── analytics.py      # Real-time stats, 30-day velocity, SLA breach reports (/analytics)
│   └── test_api_endpoints.py # Automated end-to-end integration test suite
│
└── frontend/                 # React 19 + TypeScript + Vite
    ├── src/
    │   ├── api/              # Axios HTTP client with JWT interceptors
    │   ├── components/
    │   │   ├── Layout/       # Sidebar, mobile drawer, header, role badges
    │   │   ├── Complaints/   # Card, Multi-step submission form, Detailed case view
    │   │   ├── Analytics/    # Recharts: Status donut, Category bars, 30-day area trend, SLA matrix
    │   │   ├── Map/          # Leaflet + OpenStreetMap with status markers and popups
    │   │   └── UI/           # Design system (Cards, StatCards, Badges, Modals, Inputs)
    │   ├── pages/
    │   │   ├── Auth/         # Split-screen Login & Citizen Registration
    │   │   ├── Citizen/      # Citizen Dashboard, Submission Form, My Complaints, Case Detail
    │   │   ├── Admin/        # Command Overview, Complaint Registry, User Management, SLA Analytics
    │   │   ├── Staff/        # Department Action Queue with quick status update modals
    │   │   └── MapPage.tsx   # Geospatial complaint explorer with live category/status filters
    │   └── store/            # Zustand persistent authentication store
```

---

## 👥 Pre-seeded Demonstration Credentials

| Role | Email | Password | Scope & Capabilities |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@civicpulse.gov` | `Admin@123` | Full system oversight, complaint assignment, user role management, SLA analytics |
| **Department Staff** | `staff1@civicpulse.gov` | `Staff@123` | Roads & Infrastructure queue, work logging, status transitions |
| **Department Staff** | `staff2@civicpulse.gov` | `Staff@123` | Water & Sanitation department queue |
| **Department Staff** | `staff3@civicpulse.gov` | `Staff@123` | Electricity & Power department queue |
| **Citizen Demo** | `citizen1@example.com` | `Citizen@123` | Submit complaints, upload photos, pin location, track progress, upvote |

*(Quick-fill 1-click login buttons are also provided directly on the login screen for rapid review!)*

---

## ⚡ Core Innovations & Features

1. **Intelligent Duplicate Detection**:
   - Computes haversine geospatial distance for incoming complaints against open issues.
   - If a complaint of the same category is submitted within **100 meters**, it is automatically tagged `is_duplicate = True` and linked to the master complaint ID.

2. **Automated SLA Engine**:
   - Each department configures a service level agreement (e.g. Public Safety: 2 days, Electricity: 3 days, Roads: 7 days).
   - Upon triage and assignment, an exact `sla_deadline` is computed.
   - Any unfulfilled complaint past this threshold is dynamically highlighted across dashboards as `OVERDUE` with audit trail alerts.

3. **Multi-Role Responsive UI**:
   - **Citizen View**: Guided 5-step submission wizard (Category selection -> Details -> Map pinpicker -> Photo upload -> Priority review).
   - **Staff View**: Actionable queue with tabs for personal assignments vs department-wide backlog.
   - **Admin View**: Interactive Recharts graphs, user role updates, department performance matrix, and central registry.

4. **Geospatial Intelligence Map**:
   - Leaflet + OpenStreetMap integration rendering all active complaints with interactive status color coding and detail popups.

---

## 🚀 Running the Application

### Option A: 1-Click Launch
Double-click `start.bat` in the root directory.

### Option B: Manual Launch

#### Terminal 1 — Backend (FastAPI):
```powershell
cd e:\Hackathon\backend
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```
- API Base: `http://localhost:8000`
- Swagger Docs: `http://localhost:8000/docs`

#### Terminal 2 — Frontend (Vite / React):
```powershell
cd e:\Hackathon\frontend
npm run dev
```
- Web Application: `http://localhost:5173`
