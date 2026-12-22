# CampusFind – College Lost and Found Portal

**CampusFind** is a full-stack College Lost and Found Portal built as a BCA Final Year Academic Project. It enables college students, staff, and administrators to report lost/found belongings, search and filter listings, discover **rule-based matches** (no AI or machine learning), verify ownership claims securely, and track recovery analytics.

---

## Technology Stack

- **Frontend:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Chart.js (`chart.js` + `react-chartjs-2`), Lucide Icons
- **Backend:** Node.js, Express.js REST APIs, Multer (in-memory upload validation), bcryptjs (password hashing), JSON Web Tokens (`jsonwebtoken`)
- **Database:** Supabase PostgreSQL (`pg` parameterized queries)
- **File Storage:** Supabase Storage (`@supabase/supabase-js`) for item & proof photographs

> **Zero AI/ML Guarantee:** All search, filtering, and lost-to-found item matching use deterministic JavaScript logic and parameterized SQL queries.

---

## Project Folder Structure

```text
campusfind/
├── database/
│   ├── campusfind_supabase.sql      # Complete Supabase PostgreSQL schema (9 tables) + sample data
│   └── campusfind_db.sql            # Legacy MySQL schema (for reference)
├── backend/
│   ├── .env.example                 # Environment variable template
│   ├── .env                         # Local backend configuration
│   ├── package.json
│   ├── scripts/
│   │   └── migrate-sample-uploads.js # Uploads sample images to Supabase Storage & updates DB URLs
│   ├── uploads/                     # Sample seed images (used by npm run seed:storage)
│   ├── tests/
│   │   └── api.test.js              # Automated end-to-end REST API test suite
│   └── src/
│       ├── app.js                   # Express app setup, CORS, error handler
│       ├── server.js                # Entry point & Supabase PostgreSQL connection check
│       ├── config/
│       │   ├── db.js                # PostgreSQL connection pool (pg)
│       │   ├── storage.js           # Supabase Storage upload & cleanup helpers
│       │   └── upload.js            # Multer memory storage & image validation (5MB limit)
│       ├── middleware/
│       │   ├── auth.js              # JWT authentication & role-based access control
│       │   └── validate.js          # Input & category/status validators
│       ├── utils/
│       │   ├── matching.js          # Deterministic rule-based lost/found matcher
│       │   └── history.js           # Helpers for item_history, notifications, reports, admin_logs
│       └── routes/
│           ├── auth.js              # Register, login, logout, forgot/reset password, profile
│           ├── items.js             # Lost/found CRUD, search, matches, item history
│           ├── claims.js            # Claim submission & claimant tracking
│           ├── notifications.js     # In-app notification feed & read tracking
│           ├── feedback.js          # Ratings & community feedback
│           ├── analytics.js         # Chart.js statistics endpoints
│           └── admin.js             # Admin management, approvals, verification, announcements
├── frontend/
│   ├── .env.local                   # NEXT_PUBLIC_API_URL=http://localhost:5000
│   ├── package.json
│   ├── tailwind.config.ts
│   └── src/                         # App Router pages, components, AuthContext, API client
└── README.md
```

---

## Supabase Setup (Database & File Storage)

1. Create a free project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, paste and run `database/campusfind_supabase.sql` to create all 9 tables (`users`, `lost_items`, `found_items`, `claims`, `notifications`, `feedback`, `item_history`, `reports`, `admin_logs`) and sample records.
3. In **Storage**, create a public bucket named `campusfind-uploads`.
4. Copy your PostgreSQL connection string (`DATABASE_URL`), `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` into `backend/.env`.

---

## Installation & Running Locally

### 1. Backend Setup
```bash
cd backend
cp .env.example .env   # Fill in DATABASE_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
npm install
npm run seed:storage   # Optional: uploads sample item images to Supabase Storage
npm run dev            # Runs on http://localhost:5000
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev            # Runs on http://localhost:3000
```

### 3. Run End-to-End API Tests
With Supabase credentials configured in `backend/.env`:
```bash
cd backend
npm test
```

---

## Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Administrator** | `admin@campusfind.edu` | `Admin@123` |
| **Student** | `aarav.sharma@college.edu` | `Student@123` |
| **Student** | `priya.menon@college.edu` | `Student@123` |
| **College Staff** | `kavitha.rao@college.edu` | `Staff@123` |
