# CivicPulse: Intelligent Civic Complaint Management Platform
## System Architecture & Technical Specification Document

> **Author**: Senior Software Architect  
> **Evaluation Target**: 24-Hour Municipal Innovation Hackathon  
> **Version**: 1.0.0 (Production-Ready MVP)  
> **Repository Baseline**: `e:\Hackathon`

---

## Executive Summary

**CivicPulse** is an integrated, full-stack municipal governance platform that connects citizens, municipal administrators, and department field staff into a unified, transparent lifecycle. It replaces disjointed complaint channels with an intelligent, GIS-enabled service portal featuring automated geospatial duplicate detection, SLA enforcement, supervisory escalation, and real-time performance analytics.

The platform is built as a cohesive, single-repository architecture composed of a **React 19 + TypeScript + Vite + Tailwind CSS** frontend communicating asynchronously over REST with a **FastAPI (Python 3.11)** backend backed by **SQLAlchemy ORM** and an **SQLite** transactional database.

---

## 1. System Architecture

```
+---------------------------------------------------------------------------------------+
|                                    PRESENTATION LAYER                                 |
|                                                                                       |
|   +-----------------------+   +------------------------+   +----------------------+   |
|   |     Citizen Portal    |   |     Admin Command      |   |   Staff Dispatch     |   |
|   |  - Dashboard          |   |  - Executive Overview  |   |  - Assigned Queue    |   |
|   |  - 5-Step Complaint   |   |  - Complaint Registry  |   |  - Dept Work Queue   |   |
|   |  - My Complaints      |   |  - User Management     |   |  - Status Update     |   |
|   |  - Detail & Upvote    |   |  - SLA Analytics       |   |  - Supervisor Esc.   |   |
|   +-----------------------+   +------------------------+   +----------------------+   |
|                                                                                       |
|   Shared UI: AppLayout, ErrorBoundary, StatCard, Leaflet Map, Recharts Components      |
|   Client State: Zustand (authStore with localStorage persistence)                     |
|   HTTP Transport: Axios Client with JWT Authorization Interceptor                     |
+-------------------------------------------|-------------------------------------------+
                                            | JSON / Multipart Form-Data (Port 8000)
                                            v
+---------------------------------------------------------------------------------------+
|                                  APPLICATION GATEWAY                                  |
|                         FastAPI Core Application (main.py)                             |
|                                                                                       |
|   - CORS Middleware (Localhost 5173 / 3000 / Production Origins)                      |
|   - Static Mount: /uploads -> StaticFiles(directory="uploads")                         |
|   - Global Exception Handlers & HTTP 401 / 403 / 404 / 400 Sanitization               |
+-------------------------------------------|-------------------------------------------+
                                            | Internal Dependency Injection (Depends)
                                            v
+---------------------------------------------------------------------------------------+
|                                     ROUTING LAYER                                     |
|                                                                                       |
|  +--------------------+  +--------------------+  +----------------+  +-------------+  |
|  |   /auth Router     |  | /complaints Router |  | /users Router  |  | /analytics  |  |
|  | - POST /register   |  | - POST / (Upload)  |  | - GET /users   |  | - /summary  |  |
|  | - POST /login      |  | - GET / (Filter)   |  | - PUT /{id}    |  | - /trends   |  |
|  | - GET /me          |  | - GET /{id}        |  | - GET /depts   |  | - /sla      |  |
|  |                    |  | - PUT /{id}/assign |  |                |  |             |  |
|  |                    |  | - PUT /{id}/status |  |                |  |             |  |
|  |                    |  | - POST /{id}/esc.  |  |                |  |             |  |
|  |                    |  | - GET /map/points  |  |                |  |             |  |
|  +--------------------+  +--------------------+  +----------------+  +-------------+  |
+-------------------------------------------|-------------------------------------------+
                                            | Business Logic & Algorithmic Engines
                                            v
+---------------------------------------------------------------------------------------+
|                                   DOMAIN SERVICES                                     |
|                                                                                       |
|   [Auth Service]         [Geospatial Engine]         [SLA Engine]        [Analytics]  |
|   - Bcrypt Hashing       - Haversine Distance        - Dept Threshold    - Rates      |
|   - JWT Issue/Decode     - 100m Proximity Detector   - Dynamic Deadline  - Trends     |
|   - RBAC Guards          - Coordinate Normalization  - Breach Flagging   - Dept Matrix|
+-------------------------------------------|-------------------------------------------+
                                            | SQLAlchemy Declarative Session
                                            v
+---------------------------------------------------------------------------------------+
|                                   DATA ACCESS LAYER                                   |
|                                                                                       |
|   SQLAlchemy 2.0 ORM Models: User, Department, Complaint, ComplaintUpdate,            |
|                              Escalation, Notification                                 |
|   Session Management: `SessionLocal` per-request dependency generator (`get_db`)      |
|   Physical Database: SQLite (`e:\Hackathon\backend\civicpulse.db`)                    |
+---------------------------------------------------------------------------------------+
```

### Component Communication
- **RESTful Over HTTP/1.1**: The React frontend communicates exclusively with FastAPI endpoints using `Axios`. All mutating operations (`POST`, `PUT`, `DELETE`) and queries (`GET`) transfer JSON payloads, except complaint submission which utilizes `multipart/form-data` to support binary image uploads alongside metadata.
- **Stateless Bearer Authentication**: Requests carry an HTTP `Authorization: Bearer <JWT>` header intercepted and injected by `frontend/src/api/client.ts`.
- **Database Connection Pooling**: FastAPI routes consume isolated SQLAlchemy sessions generated on-demand by `database.get_db()`, guaranteeing clean transaction boundaries and connection cleanup in the `finally` block.

---

## 2. Architecture Diagram (Mermaid)

```mermaid
flowchart TD
    subgraph Actors["Platform Stakeholders"]
        Citizen["👤 Citizen<br/>(Public User)"]
        Admin["🛡️ System Admin<br/>(Municipal Supervisor)"]
        Staff["👷 Department Staff<br/>(Field Engineer/Inspector)"]
    end

    subgraph Client["React 19 Frontend (Vite @ Port 5173)"]
        Router["React Router v6<br/>(App.tsx)"]
        
        subgraph AuthGuards["Route Guards & State"]
            Zustand["Zustand Auth Store<br/>(authStore.ts)"]
            PrivateRoute["PrivateRoute Guard<br/>(Role Validation)"]
        end

        subgraph Pages["Application Pages"]
            CP_Dash["Citizen Dashboard & Track<br/>(DashboardPage.tsx)"]
            CP_Submit["5-Step Complaint Wizard<br/>(ComplaintForm.tsx)"]
            AP_Overview["Admin Command Center<br/>(OverviewPage.tsx)"]
            AP_Complaints["Complaint Registry & Assign<br/>(AllComplaintsPage.tsx)"]
            AP_Users["User Management<br/>(UsersPage.tsx)"]
            AP_Analytics["SLA Analytics<br/>(AnalyticsPage.tsx)"]
            SP_Queue["Department Queue & Escalate<br/>(StaffQueuePage.tsx)"]
            Shared_Map["GIS Geospatial View<br/>(MapPage.tsx)"]
            Shared_Detail["Complaint Audit Detail<br/>(ComplaintDetailPage.tsx)"]
        end

        AxiosClient["Axios HTTP Client<br/>(client.ts with Auth Interceptors)"]
    end

    subgraph External["External Cloud Services"]
        OSM["OpenStreetMap Tiles<br/>(tile.openstreetmap.org)"]
    end

    subgraph Backend["FastAPI Backend (Port 8000)"]
        APIGateway["FastAPI Gateway Engine<br/>(main.py)"]
        
        subgraph Security["Security & Identity"]
            JWTService["JWT Token Service<br/>(auth.py / HS256)"]
            Bcrypt["Bcrypt Password Hasher<br/>(auth.py)"]
            RBAC["Role Dependencies<br/>(require_admin / require_staff)"]
        end

        subgraph Routers["FastAPI Routers"]
            AuthRouter["/auth<br/>(routers/auth.py)"]
            CompRouter["/complaints<br/>(routers/complaints.py)"]
            UsersRouter["/users & /departments<br/>(routers/users.py)"]
            AnalyticsRouter["/analytics<br/>(routers/analytics.py)"]
        end

        subgraph Engines["Domain Engines"]
            HaversineEngine["Haversine Duplicate Detection<br/>(<= 100m Proximity Detector)"]
            SLAEngine["SLA & Department Timers<br/>(sla_deadline calculator)"]
            EscalationEngine["Supervisor Escalation Service<br/>(Anti-duplicate, Notification)"]
        end
    end

    subgraph DataLayer["Persistence Layer"]
        ORM["SQLAlchemy ORM 2.0<br/>(models.py & database.py)"]
        SQLite[("SQLite 3 Database<br/>civicpulse.db")]
        UploadsStorage["Local Media Storage<br/>(/uploads/*.jpg, *.png)"]
    end

    %% Actor Connections
    Citizen --> Router
    Admin --> Router
    Staff --> Router

    %% Router routing
    Router --> PrivateRoute
    PrivateRoute --> Pages
    Pages --> Zustand
    Pages --> AxiosClient
    Shared_Map -.-> OSM

    %% Frontend to Backend
    AxiosClient -- "Bearer JWT + JSON / Multipart" --> APIGateway

    %% Gateway to Routers
    APIGateway --> Security
    APIGateway --> Routers

    %% Routers to Engines
    AuthRouter --> Security
    CompRouter --> HaversineEngine
    CompRouter --> SLAEngine
    CompRouter --> EscalationEngine

    %% Routers to ORM
    Routers --> ORM
    CompRouter -. "Write file" .-> UploadsStorage
    ORM --> SQLite
```

---

## 3. Frontend Structure

The frontend is housed in `e:\Hackathon\frontend` and constructed with **React 19.3**, **TypeScript**, **Tailwind CSS 3.4**, and **Vite 8.4**.

### Routing Architecture (`frontend/src/App.tsx`)
The application defines role-protected sub-trees using `<PrivateRoute allowedRoles={[...]}>`:

| Route Path | Allowed Roles | Component | Description |
| :--- | :--- | :--- | :--- |
| `/login` | Public | `LoginPage.tsx` | Split-screen authentication with fast-fill demo logins |
| `/register` | Public | `RegisterPage.tsx` | Citizen registration with immediate JWT issuing |
| `/dashboard` | `citizen` | `DashboardPage.tsx` | Personal metric cards, quick-file CTA, complaint list |
| `/submit` | `citizen` | `SubmitComplaintPage.tsx` | 5-step interactive filing wizard with Leaflet GPS |
| `/my-complaints` | `citizen` | `MyComplaintsPage.tsx` | Tabular/card view of complaints filed by the current user |
| `/complaints/:id` | Authenticated | `ComplaintDetailPage.tsx` | Full chronological timeline, attachments, actions, map |
| `/map` | Authenticated | `MapPage.tsx` | Fullscreen GIS map with live status & category filters |
| `/admin` | `admin` | `OverviewPage.tsx` | Executive KPI dashboard, intake trends, status breakdowns |
| `/admin/complaints`| `admin` | `AllComplaintsPage.tsx` | Paginated complaint management, reassignment, escalations |
| `/admin/users` | `admin` | `UsersPage.tsx` | Role filters, department allocations, active status toggles |
| `/admin/analytics` | `admin` | `AnalyticsPage.tsx` | Detailed SLA metrics, department compliance matrix |
| `/staff` | `staff` | `StaffQueuePage.tsx` | Personal queue, department queue, escalation modal |
| `/staff/complaints`| `staff` | `AllComplaintsPage.tsx` | Department-scoped complaints viewer |

### Key Component Modules
1. **Interactive Geospatial Map (`frontend/src/components/Map/ComplaintMap.tsx`)**:
   - Built on `react-leaflet` and Leaflet 1.9.
   - Features `MapUpdater`: A dynamic component using Leaflet's `useMap()` hook that recalculates `L.latLngBounds()` and executes animated viewport transitions when filtered points change.
   - Color-codes circular SVG markers by lifecycle status:
     - Pending: `#f59e0b` (Amber)
     - Assigned: `#3b82f6` (Blue)
     - In Progress: `#a855f7` (Purple)
     - Resolved: `#10b981` (Emerald)
     - Rejected / Closed: `#ef4444` / `#64748b`
   - Features rich interactive popups linking directly to complaint audit pages.
   - Features an empty-state overlay with "Clear All Filters" trigger when zero coordinates match.
2. **5-Step Submission Wizard (`frontend/src/components/Complaints/ComplaintForm.tsx`)**:
   - **Step 1**: Category Grid (10 categories with distinct Lucide icons).
   - **Step 2**: Details (Title, Description, Priority selection).
   - **Step 3**: Location Capture (Interactive map pin drop + browser GPS geolocation `navigator.geolocation.getCurrentPosition` + street address input).
   - **Step 4**: Evidence Dropzone (`react-dropzone` with client-side preview, 5MB validation).
   - **Step 5**: Review & Submit with progress tracker.
3. **Analytics Visualizations (`frontend/src/components/Analytics/`)**:
   - `StatusChart.tsx`: Recharts Donut PieChart with dynamic color mapping.
   - `CategoryChart.tsx`: Recharts Horizontal/Vertical BarChart.
   - `TrendsChart.tsx`: Recharts 30-day dual-curve AreaChart (intake vs resolution velocity).
   - `DepartmentTable.tsx`: Tabular SLA scorecard with progress indicators.
4. **Resilience & Shell (`frontend/src/components/UI/`)**:
   - `ErrorBoundary.tsx`: Catch-all lifecycle boundary preventing white screens on render anomalies.
   - `Skeleton.tsx`: Tailored pulse skeletons mimicking KPI cards and charts during API latency.
   - `AppLayout.tsx`: Responsive navigation shell with mobile drawer, brand badge, and sign-out.

### State Management (`frontend/src/store/authStore.ts`)
- Implemented with **Zustand** using the `persist` middleware.
- Persists authentication token and user profile into `localStorage` (`auth-storage`).
- Handled defensively in `api/client.ts` via an Axios request interceptor that hydrates the token from both direct `localStorage.getItem('token')` and `localStorage.getItem('auth-storage')` to prevent hydration race conditions.

---

## 4. Backend Structure

The backend is housed in `e:\Hackathon\backend` and powered by **FastAPI 0.115+** running on **Python 3.11**.

```
e:\Hackathon\backend\
├── main.py                  # FastAPI application factory, CORS, static mounts, startup hook
├── database.py              # SQLAlchemy engine, sessionmaker, and get_db dependency
├── models.py                # Declarative ORM models (User, Department, Complaint, etc.)
├── schemas.py               # Pydantic v2 schemas for request validation & response serialization
├── auth.py                  # Password hashing (bcrypt), JWT creation/validation, route dependencies
├── seed.py                  # Idempotent database seeder with realistic municipal seed data
├── routers\
│   ├── auth.py              # /auth: Registration, login, current user extraction
│   ├── complaints.py        # /complaints: Triage, GIS points, assignment, status, escalations
│   ├── users.py             # /users & /departments: Directory and departmental allocations
│   └── analytics.py         # /analytics: Executive KPIs, velocity curves, SLA summaries
└── uploads\                 # Persisted complaint photographic evidence
```

### Business Logic Modules
1. **Automated Duplicate Detection (`routers/complaints.py`)**:
   - Intercepts every complaint submission containing coordinates.
   - Queries active complaints in the same category within Bangalore bounding coordinates.
   - Runs the Haversine trigonometric formula against active records.
   - If distance $\le 100\text{ meters}$, automatically flags `is_duplicate = True` and links `duplicate_of = nb.complaint_id`.
2. **SLA Deadline Calculation (`routers/complaints.py`)**:
   - When an administrator assigns a complaint to a department via `PUT /complaints/{id}/assign`:
     $$\text{sla\_deadline} = \text{now}() + \text{timedelta}(\text{days} = \text{department.sla\_days})$$
   - Updates status to `assigned` and appends an assignment audit entry in `complaint_updates`.
3. **Supervisor Escalation Service (`routers/complaints.py`)**:
   - Endpoint: `POST /complaints/{complaint_id}/escalate`.
   - Validates that the requesting staff belongs to the assigned department.
   - Guard against duplicate escalations: Checks `if complaint.is_escalated:` and raises `400 Bad Request`.
   - Atomically records an `Escalation` row, sets `complaint.is_escalated = True`, appends a `ComplaintUpdate` timeline entry, and inserts urgent `Notification` rows for all administrators.

---

## 5. Database Design

Implemented in SQLite via SQLAlchemy Declarative Base.

### Entity Relationship Diagram

```mermaid
erDiagram
    DEPARTMENTS ||--o{ USERS : "employs"
    DEPARTMENTS ||--o{ COMPLAINTS : "resolves"
    USERS ||--o{ COMPLAINTS : "files (citizen)"
    USERS ||--o{ COMPLAINTS : "assigned_to (staff)"
    USERS ||--o{ COMPLAINT_UPDATES : "logs"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ ESCALATIONS : "initiates (staff)"
    COMPLAINTS ||--o{ COMPLAINT_UPDATES : "audit_trail"
    COMPLAINTS ||--o{ ESCALATIONS : "escalated_by"

    DEPARTMENTS {
        string id PK
        string name UK
        string description
        string head_name
        int sla_days
        datetime created_at
    }

    USERS {
        string id PK
        string email UK
        string hashed_password
        string full_name
        enum role "citizen | admin | staff"
        string department_id FK
        string phone
        bool is_active
        datetime created_at
    }

    COMPLAINTS {
        string id PK
        string complaint_id UK
        string title
        text description
        enum category "road_damage | water_supply | ..."
        enum status "pending | assigned | in_progress | resolved | closed | rejected"
        enum priority "low | medium | high | critical"
        string citizen_id FK
        string assigned_to FK
        string department_id FK
        float location_lat
        float location_lng
        string location_address
        string image_url
        datetime created_at
        datetime updated_at
        datetime resolved_at
        datetime sla_deadline
        bool is_duplicate
        string duplicate_of
        bool is_escalated
        int upvotes
        int views
    }

    COMPLAINT_UPDATES {
        string id PK
        string complaint_id FK
        string user_id FK
        enum status
        text comment
        datetime created_at
    }

    ESCALATIONS {
        string id PK
        string complaint_id FK
        string staff_id FK
        string reason
        text note
        string status
        datetime created_at
    }

    NOTIFICATIONS {
        string id PK
        string user_id FK
        string title
        text message
        bool is_read
        datetime created_at
    }
```

### Table Specifications & Constraints

| Table Name | Primary Key | Foreign Keys | Indexed Columns | Special Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `users` | `id` (UUID str) | `department_id` &rarr; `departments.id` | `id`, `email` | `email` is UNIQUE, non-null |
| `departments` | `id` (UUID str) | None | `id` | `name` is UNIQUE, non-null |
| `complaints` | `id` (UUID str) | `citizen_id` &rarr; `users.id`<br/>`assigned_to` &rarr; `users.id`<br/>`department_id` &rarr; `departments.id` | `id`, `complaint_id` | `complaint_id` UNIQUE format `CMP-YYYYMMDD-XXXX` |
| `complaint_updates`| `id` (UUID str) | `complaint_id` &rarr; `complaints.id`<br/>`user_id` &rarr; `users.id` | `id`, `complaint_id` | Cascades with complaint |
| `escalations` | `id` (UUID str) | `complaint_id` &rarr; `complaints.id`<br/>`staff_id` &rarr; `users.id` | `id`, `complaint_id` | Linked to original case |
| `notifications` | `id` (UUID str) | `user_id` &rarr; `users.id` | `id`, `user_id` | Unread flag default `False` |

---

## 6. API Architecture

All endpoints operate under the root `/` namespace and require authentication via Bearer tokens unless marked Public.

### Authentication & User Directory (`/auth`, `/users`, `/departments`)
- `POST /auth/register` *(Public)*: Registers a new citizen, returns user profile + JWT.
- `POST /auth/login` *(Public)*: Validates credentials with case-insensitive, whitespace-trimmed email lookup; returns JWT.
- `GET /auth/me` *(Authenticated)*: Returns current user's profile.
- `GET /users/` *(Staff/Admin)*: Query users with filters (`role`, `department_id`, `search`, `skip`, `limit`).
- `PUT /users/{user_id}` *(Admin only)*: Updates user role, active state, or departmental allocation.
- `GET /departments/` *(Public/Auth)*: Lists all registered municipal departments with SLA thresholds.

### Complaint Operations (`/complaints`)
- `POST /complaints/` *(Authenticated)*: Multipart endpoint accepting title, description, category, priority, coordinates, and photo evidence. Evaluates Haversine duplicate check.
- `GET /complaints/` *(Authenticated)*: Paginated list with filtering by `status`, `category`, `department_id`, `priority`, `search`, `my_complaints`, and `is_escalated`.
- `GET /complaints/{id}` *(Authenticated)*: Returns full complaint detail and increments public view counter.
- `PUT /complaints/{id}/assign` *(Admin only)*: Allocates complaint to a department and staff member; calculates `sla_deadline`.
- `PUT /complaints/{id}/status` *(Staff/Admin)*: Updates complaint status (`in_progress`, `resolved`, etc.) and appends work notes to timeline history.
- `POST /complaints/{id}/escalate` *(Staff/Admin)*: Creates persistent escalation record, flags complaint, notifies admins, logs timeline update.
- `GET /complaints/{id}/escalations` *(Authenticated)*: Retrieves supervisor escalation log for audit.
- `GET /complaints/{id}/updates` *(Authenticated)*: Retrieves chronological status change history.
- `POST /complaints/{id}/upvote` *(Authenticated)*: Increments community upvote tally.
- `DELETE /complaints/{id}` *(Admin only)*: Deletes complaint and dependent update/escalation records.
- `GET /complaints/map/points` *(Public/Auth)*: High-performance GIS endpoint returning lightweight coordinates (`lat`, `lng`, `status`, `category`, `title`, `priority`, `complaint_id`) filtered by query parameters.

### Analytics & Intelligence (`/analytics`)
- `GET /analytics/summary` *(Staff/Admin)*: Aggregates total volume, pending vs resolved counts, average resolution duration in hours, resolution rate percentage, and status/category dictionary distributions.
- `GET /analytics/trends` *(Staff/Admin)*: Calculates daily intake and resolution counts for the rolling 30-day window.
- `GET /analytics/sla` *(Staff/Admin)*: Evaluates all active cases against current UTC time; computes overdue counts, on-track counts, and departmental SLA performance matrices.

---

## 7. Security Architecture

### 1. Password Hashing
- Implemented in `backend/auth.py` using `bcrypt`.
- Passwords are salt-hashed via `bcrypt.gensalt()` and verified via `bcrypt.checkpw()`. Plaintext passwords never touch database persistence.

### 2. Token-Based Authentication
- Tokens are JSON Web Tokens (JWT) signed using the **HS256** symmetric algorithm with a 24-hour expiration window (`ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24`).
- Subject claim `sub` stores the user's unique UUID.
- Request validation is enforced by `OAuth2PasswordBearer(tokenUrl="/auth/login")`.

### 3. Role-Based Access Control (RBAC)
Enforced at the endpoint level using FastAPI dependencies:
- `auth.get_current_user`: Validates token signature, token expiration, and `user.is_active`.
- `auth.require_admin`: Confirms `user.role == UserRole.admin`; returns `403 Forbidden` otherwise.
- `auth.require_staff_or_admin`: Confirms `user.role in [UserRole.admin, UserRole.staff]`.
- **Departmental Scoping**: Staff members are forbidden from altering or escalating complaints assigned to other departments (`HTTP 403`).

---

## 8. Intelligent Features

### 1. Geospatial Duplicate Detection (Haversine Formula)
Implemented in `backend/routers/complaints.py`:
$$\Delta \phi = \text{radians}(\text{lat}_2 - \text{lat}_1), \quad \Delta \lambda = \text{radians}(\text{lng}_2 - \text{lng}_1)$$
$$a = \sin^2\left(\frac{\Delta \phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta \lambda}{2}\right)$$
$$c = 2 \cdot \arcsin(\sqrt{a}), \quad d = R \cdot c \quad (R = 6,371,000\text{ meters})$$

- When a citizen files a complaint with coordinates, the system queries non-closed complaints in the same category.
- If $d \le 100\text{ meters}$, the new complaint is automatically marked `is_duplicate = True` and references `duplicate_of = parent.complaint_id`.
- Citizens and admins immediately see the **Duplicate Warning Badge**, preventing redundant work orders.

### 2. Automated SLA Monitoring & Escalation
- Every department specifies its SLA turnaround commitment (`sla_days`: 2 to 10 days).
- Upon assignment, `sla_deadline` is calculated dynamically.
- Background and on-demand queries compare `sla_deadline < now()` to flag `BREACHED SLA`.
- The Staff Dashboard automatically aggregates overdue counts and triggers the **Supervisor Escalation Workflow** to alert municipal administrators when roadblocks occur.

### 3. Real-Time Administrative Analytics
- Evaluates resolution velocity, departmental compliance rates, and 30-day velocity curves without batch cron jobs by executing indexed aggregation queries (`func.count`, grouped filters) in `routers/analytics.py`.

---

## 9. End-to-End Civic Lifecycle Data Flow

```mermaid
sequenceDiagram
    autonumber
    actor C as Citizen
    participant F as React Frontend
    participant API as FastAPI Backend
    participant DB as SQLite DB
    actor A as Administrator
    actor S as Staff Member

    %% Step 1: Submission
    C->>F: Files complaint (Title, Cat, Lat/Lng, Image)
    F->>API: POST /complaints/ (Multipart Form-Data)
    API->>API: Execute Haversine (100m proximity check)
    API->>DB: INSERT into complaints (Status: pending)
    API-->>F: Returns 201 Created (#CMP-YYYYMMDD-XXXX)
    F-->>C: Displays submission confirmation & tracking ID

    %% Step 2: Admin Triage & Assignment
    A->>F: Opens Admin Command Portal (/admin/complaints)
    F->>API: GET /complaints/?status=pending
    API->>DB: Query pending complaints
    DB-->>API: Returns complaint records
    API-->>F: Displays complaints in registry
    A->>F: Assigns complaint to Department & Staff
    F->>API: PUT /complaints/{id}/assign (dept_id, staff_id)
    API->>API: Calculate sla_deadline = now + dept.sla_days
    API->>DB: UPDATE complaint SET status='assigned', sla_deadline=...
    API->>DB: INSERT into complaint_updates (Audit log)
    API-->>F: Returns 200 OK

    %% Step 3: Staff Investigation & Escalation
    S->>F: Opens Staff Queue (/staff)
    F->>API: GET /complaints/?department_id=dept
    API->>DB: Query assigned complaints
    DB-->>API: Returns cases
    API-->>F: Shows case (SLA Deadline Exceeded)
    S->>F: Clicks "Escalate to Supervisor"
    F->>API: POST /complaints/{id}/escalate (Reason & Note)
    API->>DB: INSERT into escalations
    API->>DB: UPDATE complaint SET is_escalated=True
    API->>DB: INSERT into notifications (Notify Admins)
    API->>DB: INSERT into complaint_updates (Timeline entry)
    API-->>F: Returns 200 OK (Badge: ESCALATED)

    %% Step 4: Resolution
    S->>F: Updates case to "Resolved" with work notes
    F->>API: PUT /complaints/{id}/status (status='resolved', comment=...)
    API->>DB: UPDATE complaint SET status='resolved', resolved_at=now
    API->>DB: INSERT into complaint_updates
    API-->>F: Returns 200 OK

    %% Step 5: Citizen Verification
    C->>F: Visits /complaints/{id}
    F->>API: GET /complaints/{id}
    API->>DB: Query complaint + timeline updates
    DB-->>API: Returns resolved state + history
    API-->>F: Renders full resolution timeline & resolved badge
```

---

## 10. Deployment Architecture

### Current Hackathon Runtime Architecture

```
+-------------------------------------------------------------------------+
|                         LOCAL HOST / WORKSTATION                        |
|                                                                         |
|  [Vite Dev / Preview Server]                  [Uvicorn ASGI Server]     |
|   Node.js v20+ Environment                     Python 3.11 Environment  |
|   Localhost:5173                               Localhost:8000           |
|   - Serves React SPA                           - Serves FastAPI REST    |
|   - Hot Module Replacement (HMR)               - Serves Static /uploads |
|   - Proxy / Direct Axios Target                - Manages SQLite lock    |
|          |                                              |               |
|          +------------ Local TCP Network ---------------+               |
|                                 |                                       |
|                                 v                                       |
|                    Local File System Storage                            |
|                    - SQLite: `backend/civicpulse.db`                    |
|                    - Media:  `backend/uploads/*`                        |
+-------------------------------------------------------------------------+
```

### Production Deployment Strategy (Recommended Target)

| Tier | Recommended Technology | Configuration |
| :--- | :--- | :--- |
| **Frontend CDN** | Cloudflare Pages / Vercel / Netlify | Static build output (`npm run build` &rarr; `/dist`). Client-side route rewrites to `index.html`. |
| **API Tier** | Docker Container on AWS ECS / GCP Cloud Run | `uvicorn main:app --workers 4 --proxy-headers`. Auto-scaling on CPU/request latency. |
| **Database Tier** | PostgreSQL 16+ (AWS RDS / Supabase) | Replace SQLite with PostgreSQL for concurrent multi-write safety and PostGIS extensions. |
| **Blob Storage** | AWS S3 / Google Cloud Storage | Offload `/uploads` directory to an S3-compatible bucket with CDN presigned URLs. |
| **Reverse Proxy** | Nginx or Cloudflare Edge | SSL termination, rate limiting (100 req/min for `/auth/login`), gzip/brotli compression. |

---

## 11. Architectural Critique & Future Enhancements

### Strengths
1. **True Cohesive Full-Stack Monorepo**: Frontend TypeScript types (`types/index.ts`) perfectly mirror Backend Pydantic models (`schemas.py`), eliminating payload drift.
2. **Deterministic Duplicate Detection**: The mathematical Haversine model runs synchronously inside the request transaction without third-party GIS cloud dependencies.
3. **Resilient UI Layer**: The inclusion of `ErrorBoundary`, specialized skeleton loaders, polymorphic array parsers in `api/complaints.ts`, and Axios retry handlers prevents user-facing application crashes.
4. **Idempotent Data Initialization**: `seed.py` seeds a full municipal environment (5 departments, 14 users, 38 geocoded cases) only when the database is empty, preventing test data corruption on restarts.

### Identified Bottlenecks & Architectural Debt
1. **SQLite Concurrency Limitation**: SQLite locks the database file on writes (`connect_args={"check_same_thread": False}`). While ideal for hackathon evaluation, high concurrent complaint filings in production would encounter `sqlite3.OperationalError: database is locked`. **Recommendation**: Migrate connection string to PostgreSQL.
2. **Local Disk Media Storage**: Uploaded complaint photographs are saved to the local `uploads/` directory on the server disk. In containerized cloud deployments, containers are ephemeral and local uploads would be lost upon restart. **Recommendation**: Implement an S3/GCS adapter in `routers/complaints.py`.
3. **Polling vs WebSockets for Live Map Updates**: The Leaflet map currently refetches points on filter changes and component mount. **Recommendation**: Implement FastAPI WebSockets or Server-Sent Events (SSE) to broadcast real-time pin updates as new complaints are submitted.
4. **Password Reset & Email Verification**: Currently, user onboarding is immediate without email verification or self-service password reset flows.

---

*Document certified complete and verified against live source code on November 28, 2026.*
