# CampusFind – College Lost and Found Portal

**CampusFind** is a full-stack College Lost and Found Portal built as a BCA Final Year Academic Project. It enables college students, staff, and administrators to report lost/found belongings, search and filter listings, discover **rule-based matches** (no AI or machine learning), verify ownership claims securely, and track recovery analytics.

The application runs **100% on Supabase** (Supabase Auth, Supabase PostgreSQL with Row Level Security & RPCs, and Supabase Storage) paired with a Next.js 14 frontend—with no separate Express backend server required.

---

## Technology Stack

- **Frontend:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Chart.js (`chart.js` + `react-chartjs-2`), Lucide Icons
- **Backend-as-a-Service (100% Supabase):**
  - **Supabase Auth:** Email/password authentication, password recovery (`/reset-password`), and automatic profile creation trigger (`auth.users` → `public.profiles`)
  - **Supabase PostgreSQL:** 9 relational tables, privacy-preserving SQL Views (column masking for `identifying_info` and contact info), Row Level Security (RLS) policies, and atomic `SECURITY DEFINER` RPC functions
  - **Supabase Storage:** Direct browser-to-storage image uploads and cleanup in the `campusfind-uploads` bucket

> **Zero AI/ML Guarantee:** All search, filtering, and lost-to-found item matching use deterministic TypeScript rules (`frontend/src/lib/matching.ts`) and parameterized Supabase queries.

---

## Project Folder Structure

```text
campusfind/
├── database/
│   ├── campusfind_supabase.sql      # Complete Supabase schema, RLS, Views, RPCs & Storage policies
│   ├── campusfind_db.sql            # Legacy MySQL schema (for reference)
│   └── sample-uploads/              # Sample item images used by `npm run seed`
├── frontend/
│   ├── .env.example                 # Supabase environment variable template
│   ├── package.json
│   ├── scripts/
│   │   └── seed-supabase.mjs        # Seeds demo Auth users, sample items & Supabase Storage images
│   ├── tailwind.config.ts
│   └── src/
│       ├── app/                     # Next.js App Router pages (user, public, and admin portals)
│       ├── components/              # Navbar, Footer, DashboardShell, ItemCard, AnalyticsCharts
│       ├── context/AuthContext.tsx  # Supabase Auth session & profile state provider
│       ├── lib/
│       │   ├── supabase.ts          # Supabase browser client
│       │   ├── storage.ts           # Direct Supabase Storage upload/delete helpers
│       │   ├── matching.ts          # Deterministic rule-based lost/found matcher
│       │   └── api.ts               # Typed Supabase queries & RPC wrappers
│       └── types/index.ts
└── README.md
```

---

## Supabase Setup & Running Locally

### 1. Create & Configure Your Supabase Project
1. Create a free project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, paste and run `database/campusfind_supabase.sql`. This creates:
   - All 9 tables (`profiles`, `lost_items`, `found_items`, `claims`, `notifications`, `feedback`, `item_history`, `reports`, `admin_logs`)
   - Signup trigger (`on_auth_user_created`) and profile role/status guard (`trg_guard_profile_update`)
   - Privacy-preserving Views (`public_lost_items`, `public_found_items`, `public_feedback`, `public_item_history`, `my_claims_view`, `admin_*_view`)
   - Row Level Security (RLS) policies on every table
   - Atomic Postgres RPC functions for reporting, claiming, analytics, and admin workflows
   - Public Storage bucket `campusfind-uploads` with RLS policies
3. In **Authentication → URL Configuration**:
   - Set **Site URL** to `http://localhost:3000`
   - Add `http://localhost:3000/reset-password` to **Redirect URLs**
   - *(Optional for quick academic demos)* Under **Authentication → Providers → Email**, disable **Confirm email** if you want newly registered users to log in immediately without email verification.

### 2. Configure Frontend Environment & Seed Demo Data
```bash
cd frontend
cp .env.example .env.local
```
Fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and (temporarily for seeding) `SUPABASE_SERVICE_ROLE_KEY` from **Supabase Dashboard → Project Settings → API**.

Then install dependencies, seed the demo users & sample images/items, and start Next.js:
```bash
npm install
npm run seed    # Creates demo Auth users, uploads sample images to Storage, seeds sample records
npm run dev     # Runs on http://localhost:3000
```

> **Security Tip:** After running `npm run seed`, you can remove `SUPABASE_SERVICE_ROLE_KEY` from `.env.local` since the Next.js app only uses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

---

## Demo Accounts (Created by `npm run seed`)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Administrator** | `admin@campusfind.edu` | `Admin@123` |
| **Student** | `aarav.sharma@college.edu` | `Student@123` |
| **Student** | `priya.menon@college.edu` | `Student@123` |
| **College Staff** | `kavitha.rao@college.edu` | `Staff@123` |
