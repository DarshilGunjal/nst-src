# NST ADYPU Student Representative Council (SRC) · 2026–2030 Cohort Portal

Central student-facing governance, issue resolution, town hall, clubs, calendar, and opportunities web application for the **Ramanujan**, **Turing**, and **Hopper** cohorts at **Newton School of Technology · ADYPU Campus, Pune**.

## Architecture & Modules

1. **Student Voice & Issue Tracker (`/`)**:
   - **Raise a Concern**: Strict categorization under SRC domains (`Student Experience & Welfare`, `Hostel & Residential Life`, `Clubs & Organisations`, `Events & Culture`), batch tags (`Ramanujan`, `Turing`, `Hopper`), urgency tiers, and **Anonymous Submission** vs. **Public Attribution** privacy controls.
   - **Live Resolution Pipeline**: Toggleable 4-column Kanban pipeline (`Submitted → Under Review → Escalated to NST Management → Resolved`) and Editorial Index table with real-time upvoting and ticket dossier drawer.
2. **Town Hall & Institutional Engagement Hub (`/town-hall`)**:
   - Upcoming consultation schedule, pre-submitted floor questions queue, downloadable `.md` Town Hall minutes, and the **"You Said, We Did" Changelog**.
3. **Campus Events & Shared Calendar (`/calendar`)**:
   - Interactive December 2026 calendar grid + filterable event stream across cohorts with live RSVPs.
4. **Clubs & Student Organisations Directory (`/clubs`)**:
   - Directory of student clubs with annual goals, leads, resource needs, and a collaboration / new initiative proposal pipeline.
5. **Opportunities & Holistic Development Board (`/opportunities`)**:
   - Filterable external competitions, internships, seed micro-grants, volunteering, and leadership openings with persistent bookmarks.
6. **SRC Admin Dashboard (`/admin` — Protected)**:
   - Role-gated console for the 4 elected SRC representatives (`role === 'src_admin'`) to update ticket statuses, post official management responses, atomically merge recurring duplicate tickets (deduplicating unique voter upvotes), publish events/opportunities/changelog items, and review club proposals.

## Backend, Auth & Real-Time Sync

- **Localhost Runtime**: Backed by Node 24's built-in ACID SQLite (`node:sqlite` stored in `.data/nst-src.db`), HMAC-SHA256 signed `HttpOnly` cookie sessions, NST ADYPU student email domain verification (`@adypu.edu.in`, `@nst.adypu.edu.in`, `@newtonschool.co`, `@nst.edu.in`), and Server-Sent Events (`/api/realtime`) for live cross-tab updates.
- **Production Supabase Schema**: Complete PostgreSQL schema, Row-Level Security policies, public anonymous-safe views, and Realtime publication setup included in `supabase/migrations/001_initial_schema.sql`.

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
