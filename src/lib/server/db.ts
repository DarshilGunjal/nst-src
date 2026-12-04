import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

declare global {
  var __nstSrcDb: DatabaseSync | undefined;
  var __nstSrcDbInitialized: boolean | undefined;
}

function getDbPath(): string {
  const isReadOnlyRuntime = Boolean(
    process.env.VERCEL ||
      process.env.VERCEL_ENV ||
      process.env.AWS_LAMBDA_FUNCTION_NAME
  );

  if (!isReadOnlyRuntime) {
    try {
      const localDir = path.join(process.cwd(), '.data');
      if (!fs.existsSync(localDir)) {
        fs.mkdirSync(localDir, { recursive: true });
      }
      fs.accessSync(localDir, fs.constants.W_OK);
      return path.join(localDir, 'nst-src.db');
    } catch {
      // Fallback to writable temp directory if cwd is read-only
    }
  }

  try {
    const tmpDir = path.join(os.tmpdir(), 'nst-src-data');
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }
    return path.join(tmpDir, 'nst-src.db');
  } catch {
    return ':memory:';
  }
}

export function getDb(): DatabaseSync {
  if (!globalThis.__nstSrcDb) {
    const dbPath = getDbPath();
    let db: DatabaseSync;
    try {
      db = new DatabaseSync(dbPath, { enableForeignKeys: true });
    } catch {
      db = new DatabaseSync(':memory:', { enableForeignKeys: true });
    }
    try {
      db.exec('PRAGMA busy_timeout = 5000;');
      if (dbPath !== ':memory:') {
        db.exec('PRAGMA journal_mode = WAL;');
      }
    } catch {
      // Safe fallback when WAL is unavailable in ephemeral filesystems
    }
    db.exec('PRAGMA foreign_keys = ON;');
    globalThis.__nstSrcDb = db;
  }
  if (!globalThis.__nstSrcDbInitialized) {
    initializeSchema(globalThis.__nstSrcDb);
    seedIfEmpty(globalThis.__nstSrcDb);
    globalThis.__nstSrcDbInitialized = true;
  }
  return globalThis.__nstSrcDb;
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      batch TEXT NOT NULL CHECK (batch IN ('Ramanujan', 'Turing', 'Hopper')),
      role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'src_admin')),
      portfolio_title TEXT,
      hostel_block TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_challenges (
      email TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      pending_name TEXT NOT NULL,
      pending_batch TEXT NOT NULL,
      pending_hostel TEXT,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS issues (
      id TEXT PRIMARY KEY,
      ticket_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      domain TEXT NOT NULL,
      sub_category TEXT NOT NULL,
      batch TEXT NOT NULL CHECK (batch IN ('Ramanujan', 'Turing', 'Hopper')),
      location_tag TEXT,
      urgency TEXT NOT NULL DEFAULT 'Standard',
      status TEXT NOT NULL DEFAULT 'Submitted',
      is_anonymous INTEGER NOT NULL DEFAULT 0,
      author_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      merged_into_id TEXT REFERENCES issues(id) ON DELETE SET NULL,
      admin_response TEXT,
      admin_responder_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS issue_upvotes (
      issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (issue_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS issue_comments (
      id TEXT PRIMARY KEY,
      issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      is_anonymous INTEGER NOT NULL DEFAULT 0,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS town_halls (
      id TEXT PRIMARY KEY,
      session_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      scheduled_at TEXT NOT NULL,
      venue TEXT NOT NULL,
      status TEXT NOT NULL,
      agenda_json TEXT NOT NULL,
      minutes_title TEXT,
      minutes_summary TEXT,
      minutes_body TEXT,
      attendee_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS town_hall_questions (
      id TEXT PRIMARY KEY,
      town_hall_id TEXT NOT NULL REFERENCES town_halls(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      question TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Queued',
      upvotes INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS changelog_entries (
      id TEXT PRIMARY KEY,
      changelog_code TEXT NOT NULL UNIQUE,
      you_said TEXT NOT NULL,
      we_did TEXT NOT NULL,
      domain TEXT NOT NULL,
      impact_metric TEXT NOT NULL,
      linked_tickets_count INTEGER NOT NULL DEFAULT 1,
      published_by TEXT NOT NULL,
      effective_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS campus_events (
      id TEXT PRIMARY KEY,
      event_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      organizer TEXT NOT NULL,
      batch_scope TEXT NOT NULL,
      start_at TEXT NOT NULL,
      end_at TEXT NOT NULL,
      venue TEXT NOT NULL,
      description TEXT NOT NULL,
      registration_required INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS event_rsvps (
      event_id TEXT NOT NULL REFERENCES campus_events(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (event_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS clubs (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      batch_focus TEXT NOT NULL,
      lead_name TEXT NOT NULL,
      lead_batch TEXT NOT NULL,
      lead_email TEXT NOT NULL,
      member_count INTEGER NOT NULL,
      meeting_cadence TEXT NOT NULL,
      annual_goals_json TEXT NOT NULL,
      resource_needs_json TEXT NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS club_proposals (
      id TEXT PRIMARY KEY,
      proposal_code TEXT NOT NULL UNIQUE,
      club_id TEXT REFERENCES clubs(id) ON DELETE SET NULL,
      proposal_type TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      requested_resources TEXT NOT NULL,
      proposer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'Pending Review',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS opportunities (
      id TEXT PRIMARY KEY,
      opp_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      organization TEXT NOT NULL,
      domain TEXT NOT NULL,
      deadline TEXT NOT NULL,
      is_rolling INTEGER NOT NULL DEFAULT 0,
      stipend_or_prize TEXT NOT NULL,
      eligibility TEXT NOT NULL,
      apply_url TEXT NOT NULL,
      summary TEXT NOT NULL,
      tags_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS opportunity_bookmarks (
      opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (opportunity_id, user_id)
    );
  `);
}

function seedIfEmpty(db: DatabaseSync): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (Number(row?.count ?? 0) > 0) {
    return;
  }

  db.exec('BEGIN IMMEDIATE TRANSACTION;');
  try {
    const insertUser = db.prepare(`
      INSERT INTO users (id, email, name, batch, role, portfolio_title, hostel_block, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const users: Array<[string, string, string, string, string, string | null, string | null, string]> = [
      // 4 Elected SRC Representatives
      ['usr_admin_1', 'aarav.mehta@adypu.edu.in', 'Aarav Mehta', 'Ramanujan', 'src_admin', 'SRC President · Management Liaison', 'Hostel A · 304', '2026-08-10T09:00:00Z'],
      ['usr_admin_2', 'diya.kulkarni@adypu.edu.in', 'Diya Kulkarni', 'Turing', 'src_admin', 'VP · Student Experience & Welfare', 'Hostel B · 214', '2026-08-10T09:00:00Z'],
      ['usr_admin_3', 'kabir.sharma@adypu.edu.in', 'Kabir Sharma', 'Hopper', 'src_admin', 'General Secretary · Hostel & Residential Life', 'Hostel C · 118', '2026-08-10T09:00:00Z'],
      ['usr_admin_4', 'meera.nair@adypu.edu.in', 'Meera Nair', 'Ramanujan', 'src_admin', 'Coordinator · Clubs, Events & Culture', 'Hostel B · 408', '2026-08-10T09:00:00Z'],
      // Students across Ramanujan, Turing, Hopper
      ['usr_stu_1', 'ananya.verma@adypu.edu.in', 'Ananya Verma', 'Turing', 'student', null, 'Hostel B · 312', '2026-08-18T10:00:00Z'],
      ['usr_stu_2', 'rohan.das@adypu.edu.in', 'Rohan Das', 'Ramanujan', 'student', null, 'Hostel A · 109', '2026-08-18T10:15:00Z'],
      ['usr_stu_3', 'ishaan.patel@adypu.edu.in', 'Ishaan Patel', 'Hopper', 'student', null, 'Hostel C · 402', '2026-08-19T11:20:00Z'],
      ['usr_stu_4', 'sana.khan@newtonschool.co', 'Sana Khan', 'Turing', 'student', null, 'Hostel B · 119', '2026-08-20T14:00:00Z'],
      ['usr_stu_5', 'vikram.rao@adypu.edu.in', 'Vikram Rao', 'Ramanujan', 'student', null, 'Hostel A · 220', '2026-08-21T08:30:00Z'],
      ['usr_stu_6', 'tara.bose@adypu.edu.in', 'Tara Bose', 'Hopper', 'student', null, 'Hostel C · 305', '2026-08-22T16:45:00Z'],
    ];

    for (const u of users) {
      insertUser.run(...u);
    }

    const insertIssue = db.prepare(`
      INSERT INTO issues (
        id, ticket_code, title, description, domain, sub_category, batch, location_tag,
        urgency, status, is_anonymous, author_user_id, merged_into_id, admin_response,
        admin_responder_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const issues: Array<[
      string, string, string, string, string, string, string, string | null,
      string, string, number, string, string | null, string | null, string | null, string, string
    ]> = [
      [
        'iss_01', 'SRC-26-041',
        'Extend evening shuttle frequency between NST ADYPU Academic Block & Viman Nagar / Lohegaon till 11:30 PM',
        'Students staying back for ICPC practice, robotics lab builds, and design critiques routinely miss the 9:45 PM shuttle. Adding a 10:30 PM and 11:30 PM loop on weekdays avoids unsafe late-night cab waits along Charholi–Lohegaon road.',
        'Student Experience & Welfare', 'Transport', 'Turing', 'ADYPU Main Gate & Shuttle Bay',
        'Urgent', 'Escalated to NST Management', 0, 'usr_stu_1', null,
        'Consolidated 48 batch signatures and submitted route logs to Campus Operations on Nov 26. Transport Vendor SLA amendment is in final sign-off for a 2-bus night pilot starting Dec 8.',
        'usr_admin_2', '2026-11-22T17:15:00Z', '2026-11-29T10:30:00Z',
      ],
      [
        'iss_02', 'SRC-26-042',
        'Hostel C 4th-floor hot water geysers tripping MCBs during 7–9 AM peak hours',
        'Three geyser units in Wing C4 repeatedly trip the floor distribution breaker whenever more than two showers run concurrently, leaving Hopper batch residents with cold water before 9 AM lectures.',
        'Hostel & Residential Life', 'Maintenance', 'Hopper', 'Hostel C · Floor 4',
        'Urgent', 'Under Review', 1, 'usr_stu_3', null,
        'Chief Electrician inspected Wing C4 panel load on Nov 29; load-balancing split across two 32A phases scheduled for inspection.',
        'usr_admin_3', '2026-11-25T07:45:00Z', '2026-11-29T18:10:00Z',
      ],
      [
        'iss_03', 'SRC-26-043',
        'High-protein vegetarian dinner macros & separate allergen labeling in Central Mess',
        'Currently dinner paneer/soya servings run out by 8:30 PM for late-lab students, and peanut/sesame oils are not clearly marked on the serving counter cards.',
        'Student Experience & Welfare', 'Food', 'Ramanujan', 'Central Dining Hall',
        'Priority', 'Resolved', 0, 'usr_stu_2', null,
        'Implemented with Mess Committee: batch-reserved protein trays replenished at 8:45 PM and permanent laminated allergen placards installed at every counter.',
        'usr_admin_2', '2026-11-12T13:20:00Z', '2026-11-24T19:00:00Z',
      ],
      [
        'iss_04', 'SRC-26-044',
        'Dedicated hardware storage lockers in Robotics & Systems Lab for inter-batch teams',
        'Prototype PCBs, LiPo batteries, and CNC parts from Ramanujan and Hopper teams are currently stored in open cardboard crates with no lockable inventory cabinet.',
        'Clubs & Organisations', 'Space & Labs', 'Ramanujan', 'Innovation Lab B-201',
        'Priority', 'Escalated to NST Management', 0, 'usr_stu_5', null,
        'Lab safety audit completed. Fire-rated LiPo charging cabinet and 18 steel lockers requisitioned in Q4 Infrastructure Budget.',
        'usr_admin_1', '2026-11-18T11:10:00Z', '2026-11-28T15:40:00Z',
      ],
      [
        'iss_05', 'SRC-26-045',
        'Night-time biometric turnstile latency & dark pathway lighting behind Hostel B',
        'Two LED bollards along the walkway from Library North Exit to Hostel B have been flickering/off for 6 days, and the secondary turnstile scanner stalls for 10+ seconds.',
        'Student Experience & Welfare', 'Safety', 'Turing', 'Library North Walkway',
        'Urgent', 'Under Review', 1, 'usr_stu_4', null,
        'Security Chief flagged for immediate lamp ballast replacement and RFID firmware reset tonight.',
        'usr_admin_3', '2026-11-28T22:05:00Z', '2026-11-30T09:15:00Z',
      ],
      [
        'iss_06', 'SRC-26-046',
        'Standardize cross-batch club reimbursement turnaround under 7 working days',
        'Club leads from E-Cell and Design Studio waited 4+ weeks for reimbursement of small workshop print & component bills under ₹4,000, stalling student-led sessions.',
        'Clubs & Organisations', 'Funding & Budget', 'Hopper', 'Student Affairs Desk',
        'Priority', 'Submitted', 0, 'usr_stu_6', null,
        null, null, '2026-11-30T14:20:00Z', '2026-11-30T14:20:00Z',
      ],
      [
        'iss_07', 'SRC-26-047',
        'Wheelchair & crutches step-free ramp signage for Lecture Hall 3 side entrance',
        'While the rear elevator works, students with temporary sports injuries cannot identify the step-free route into LH-3 without walking around the main plaza.',
        'Student Experience & Welfare', 'Accessibility', 'Turing', 'Academic Block · LH-3',
        'Standard', 'Resolved', 1, 'usr_stu_1', null,
        'Tactile directional signage and auto-door hold latch installed by Facilities on Nov 21.',
        'usr_admin_2', '2026-11-08T10:00:00Z', '2026-11-21T16:30:00Z',
      ],
      [
        'iss_08', 'SRC-26-048',
        'Noise curfew coordination between Acoustic Jam sessions and quiet study zones',
        'Thursday evening open-mic sound checks in the Central Courtyard echo into the 2nd-floor silent reading wing of the Library between 6–8 PM.',
        'Events & Culture', 'Scheduling & Noise', 'Ramanujan', 'Central Courtyard & Library',
        'Standard', 'Under Review', 0, 'usr_stu_2', null,
        'Drafting a joint decibel & speaker-orientation protocol with Resonance Club ahead of Town Hall #04.',
        'usr_admin_4', '2026-11-27T18:50:00Z', '2026-11-30T12:00:00Z',
      ],
      [
        'iss_09', 'SRC-26-049',
        'Hostel B washing machine drum sanitization & QR booking slot enforcement',
        'Laundry Room B2 has two machines with detergent-tray mold buildup and unbooked clothes left inside drums past slot expiry.',
        'Hostel & Residential Life', 'Cleanliness', 'Turing', 'Hostel B · Laundry Bay',
        'Standard', 'Submitted', 1, 'usr_stu_4', null,
        null, null, '2026-11-30T19:40:00Z', '2026-11-30T19:40:00Z',
      ],
      [
        'iss_10', 'SRC-26-050',
        'Duplicate report: Late-night 11 PM NST ADYPU shuttle needed after Coding Labs',
        'Many Hopper students finishing evening DSA labs around 10:45 PM have no campus shuttle toward Lohegaon / Viman Nagar pickup points.',
        'Student Experience & Welfare', 'Transport', 'Hopper', 'Academic Block Gate 2',
        'Priority', 'Submitted', 0, 'usr_stu_3', null,
        null, null, '2026-12-01T05:10:00Z', '2026-12-01T05:10:00Z',
      ],
    ];

    for (const iss of issues) {
      insertIssue.run(...iss);
    }

    const insertUpvote = db.prepare(`
      INSERT INTO issue_upvotes (issue_id, user_id, created_at) VALUES (?, ?, ?)
    `);

    const upvoteSeed: Array<[string, string[]]> = [
      ['iss_01', ['usr_stu_1', 'usr_stu_2', 'usr_stu_3', 'usr_stu_4', 'usr_stu_5', 'usr_stu_6', 'usr_admin_1', 'usr_admin_2']],
      ['iss_02', ['usr_stu_3', 'usr_stu_1', 'usr_stu_2', 'usr_stu_5', 'usr_stu_6', 'usr_admin_3']],
      ['iss_03', ['usr_stu_2', 'usr_stu_1', 'usr_stu_4', 'usr_stu_5', 'usr_admin_2']],
      ['iss_04', ['usr_stu_5', 'usr_stu_2', 'usr_stu_3', 'usr_stu_6', 'usr_admin_1']],
      ['iss_05', ['usr_stu_4', 'usr_stu_1', 'usr_stu_3', 'usr_stu_6']],
      ['iss_06', ['usr_stu_6', 'usr_stu_2', 'usr_stu_5', 'usr_admin_4']],
      ['iss_07', ['usr_stu_1', 'usr_stu_4', 'usr_admin_2']],
      ['iss_08', ['usr_stu_2', 'usr_stu_5', 'usr_admin_4']],
      ['iss_09', ['usr_stu_4', 'usr_stu_1']],
      ['iss_10', ['usr_stu_3', 'usr_stu_6']],
    ];

    for (const [issueId, userIds] of upvoteSeed) {
      for (const uid of userIds) {
        insertUpvote.run(issueId, uid, '2026-11-30T12:00:00Z');
      }
    }

    const insertComment = db.prepare(`
      INSERT INTO issue_comments (id, issue_id, user_id, is_anonymous, body, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertComment.run(
      'cmt_01', 'iss_01', 'usr_admin_2', 0,
      'Transport committee reviewed 14 days of library exit logs—peak late departure is 10:55 PM. Pilot schedule will be shared at Town Hall #04.',
      '2026-11-29T10:35:00Z'
    );
    insertComment.run(
      'cmt_02', 'iss_02', 'usr_stu_6', 1,
      'Confirmed on C4 North wing this morning—breaker tripped twice between 7:40 and 8:05 AM.',
      '2026-11-30T08:15:00Z'
    );

    const insertTownHall = db.prepare(`
      INSERT INTO town_halls (
        id, session_code, title, scheduled_at, venue, status, agenda_json,
        minutes_title, minutes_summary, minutes_body, attendee_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertTownHall.run(
      'th_04', 'TH-2026-04',
      'SRC Open Consultation #04: Night Transit, Winter Hostel Audits & Club Budgets',
      '2026-12-06T17:30:00+05:30',
      'NST Main Auditorium · Ground Floor + Live Stream',
      'Upcoming',
      JSON.stringify([
        'Transport SLA update: 10:30 PM & 11:30 PM weekday metro shuttle trial',
        'Hostel C geyser phase-balancing & Hostel B laundry hygiene schedule',
        'Q1 2027 Club Seed Fund & 7-day micro-reimbursement fast track',
        'Open floor Q&A across Ramanujan, Turing, and Hopper cohorts',
      ]),
      null, null, null, 142
    );

    insertTownHall.run(
      'th_03', 'TH-2026-03',
      'SRC Town Hall #03: 24/7 Makerspace Access & Mess Nutrition Charter',
      '2026-11-14T17:30:00+05:30',
      'NST Main Auditorium',
      'Completed',
      JSON.stringify([
        '24/7 ID-card access policy for Coding Studio & Robotics Bay',
        'Mess protein replenishment SLA and allergen signage',
        'Inter-collegiate travel reimbursement guidelines',
      ]),
      'Minutes — SRC Town Hall #03 (Nov 14, 2026)',
      'Unanimous ratification of late-night Makerspace card-tap protocol, guaranteed 8:45 PM protein tray refill in Central Mess, and emergency hostel maintenance escalation SLA.',
      `# NST Student Representative Council (2026–2030)\n## Official Meeting Minutes — Town Hall #03 (TH-2026-03)\n**Date:** November 14, 2026 · 17:30 IST\n**Venue:** NST Main Auditorium\n**Chair:** Aarav Mehta (SRC President, Ramanujan) & Diya Kulkarni (VP Welfare, Turing)\n**Attendance:** 218 students across Ramanujan, Turing, and Hopper + Dean of Student Affairs\n\n### 1. 24/7 Makerspace & Coding Lab Access\n- **Resolution:** Approved biometric + RFID student card access until 02:00 AM on weekdays and 24-hour weekend window during hackathons.\n- **Action Owner:** Campus IT & Security Office (implemented Nov 19).\n\n### 2. Central Mess Nutrition & Allergen Labeling\n- **Resolution:** Dedicated protein reserve trays held until 20:45 IST for late-lab students; mandatory allergen icons (peanut, dairy, gluten, sesame) placed on all counter cards.\n- **Action Owner:** Diya Kulkarni + Mess Vendor Supervisor (implemented Nov 24).\n\n### 3. Hostel Maintenance 24-Hour Triage SLA\n- **Resolution:** Plumbing, electrical breaker, and security lock failures elevated to Urgent Tier with 24-hour physical inspection guarantee.\n- **Action Owner:** Kabir Sharma (General Secretary).\n\n*Certified by NST Student Representative Council — Archive ID: SRC-MIN-2026-03*`,
      218
    );

    insertTownHall.run(
      'th_02', 'TH-2026-02',
      'SRC Town Hall #02: Campus Fest Charter & Inter-Batch Governance',
      '2026-10-10T17:00:00+05:30',
      'Ramanujan Seminar Hall 102',
      'Completed',
      JSON.stringify([
        'Establishing cross-batch club leadership quotas (Ramanujan + Turing + Hopper)',
        'Acoustic courtyard quiet hours & exam-week moratorium',
        'External competition travel grant pool allocation',
      ]),
      'Minutes — SRC Town Hall #02 (Oct 10, 2026)',
      'Adopted the Tri-Batch Club Governance Rule requiring every funded club to include representatives from at least two cohorts, and established the ₹2.5L External Competition Travel Pool.',
      `# NST Student Representative Council (2026–2030)\n## Official Meeting Minutes — Town Hall #02 (TH-2026-02)\n**Date:** October 10, 2026 · 17:00 IST\n**Venue:** Ramanujan Seminar Hall 102\n**Attendance:** 174 students across all three cohorts\n\n### 1. Tri-Batch Representation Charter\n- Every SRC-chartered club must maintain active student participation across Ramanujan, Turing, and Hopper batches to prevent cohort silos.\n\n### 2. External Competition Travel Grant\n- Established ₹2,50,000 semester travel & registration reimbursement pool for ICPC, Smart India Hackathon, design sprints, and robotics nationals.\n\n*Certified by NST Student Representative Council — Archive ID: SRC-MIN-2026-02*`,
      174
    );

    const insertTHQ = db.prepare(`
      INSERT INTO town_hall_questions (id, town_hall_id, user_id, question, status, upvotes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertTHQ.run(
      'thq_01', 'th_04', 'usr_stu_1',
      'Will the 11:30 PM metro shuttle pilot run on Saturdays as well during Winter Buildathon?',
      'Queued', 19, '2026-11-29T14:00:00Z'
    );
    insertTHQ.run(
      'thq_02', 'th_04', 'usr_stu_3',
      'Can Hopper batch first-years apply directly to the External Competition Travel Pool without a faculty co-signer?',
      'Queued', 14, '2026-11-30T11:20:00Z'
    );

    const insertChangelog = db.prepare(`
      INSERT INTO changelog_entries (
        id, changelog_code, you_said, we_did, domain, impact_metric, linked_tickets_count, published_by, effective_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const changelogs: Array<[string, string, string, string, string, string, number, string, string]> = [
      [
        'chg_01', 'YSWD-014',
        'Late-lab students from Turing and Ramanujan repeatedly ran out of high-protein vegetarian dishes by 8:30 PM and lacked clear food allergen signs.',
        'Instituted a mandatory 8:45 PM reserved protein tray refill and deployed permanent allergen placards across all 6 Central Mess serving bays.',
        'Student Experience & Welfare', '100% evening protein availability', 11, 'Diya Kulkarni · VP Welfare', '2026-11-24',
      ],
      [
        'chg_02', 'YSWD-013',
        'Coding Studio & Makerspace closed abruptly at 10:00 PM, cutting short team sprint prep before regional hackathons.',
        'Secured NST Management approval for ID-card extended access until 02:00 AM weekdays and 24-hour weekend hackathon windows with night security check-in.',
        'Clubs & Organisations', '+4 hrs daily lab access', 19, 'Aarav Mehta · SRC President', '2026-11-19',
      ],
      [
        'chg_03', 'YSWD-012',
        'Students recovering from ankle/knee injuries had no visible signage for the step-free entrance into Lecture Hall 3.',
        'Installed high-contrast accessibility wayfinding signage and an automatic hold-open door latch at the LH-3 side ramp.',
        'Student Experience & Welfare', '48h turnaround from report', 4, 'Diya Kulkarni · VP Welfare', '2026-11-21',
      ],
      [
        'chg_04', 'YSWD-011',
        'Hostel Wing B drinking water TDS spiked above acceptable thresholds and two RO coolers stayed offline over a weekend.',
        'Replaced all RO membrane cartridges across Hostels A, B, and C, and published weekly automated TDS inspection logs on notice boards.',
        'Hostel & Residential Life', 'TDS reduced to 42 ppm avg', 15, 'Kabir Sharma · Gen Sec', '2026-11-10',
      ],
      [
        'chg_05', 'YSWD-010',
        'Inter-collegiate competition teams struggled to fund registration fees and rail/bus travel upfront.',
        'Launched the ₹2.5L SRC Competition Travel Grant with transparent rubric and direct 50% advance disbursement.',
        'Events & Culture', '14 teams funded in Q4', 9, 'Meera Nair · Clubs & Culture', '2026-10-28',
      ],
    ];
    for (const c of changelogs) {
      insertChangelog.run(...c);
    }

    const insertEvent = db.prepare(`
      INSERT INTO campus_events (
        id, event_code, title, category, organizer, batch_scope, start_at, end_at, venue, description, registration_required
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const events: Array<[string, string, string, string, string, string, string, string, string, string, number]> = [
      [
        'evt_01', 'CAL-2612-01', 'SRC Open Town Hall #04', 'Town Hall',
        'Student Representative Council', 'All Cohorts',
        '2026-12-06T17:30:00+05:30', '2026-12-06T19:00:00+05:30',
        'NST Main Auditorium',
        'Live Q&A with the 4 elected SRC representatives and Campus Operations covering night shuttle pilot, hostel audits, and club grants.', 0,
      ],
      [
        'evt_02', 'CAL-2612-02', 'NST Winter Buildathon 36H', 'Campus Fest',
        'Tensor & Systems Lab × Venture Foundry', 'All Cohorts',
        '2026-12-12T09:00:00+05:30', '2026-12-13T21:00:00+05:30',
        'Innovation Atrium & Lab B-201',
        'Cross-cohort 36-hour engineering and product sprint. Mixed teams across Ramanujan, Turing, and Hopper receive hardware kits and cloud credits.', 1,
      ],
      [
        'evt_03', 'CAL-2612-03', 'Pune Inter-Collegiate ICPC Regional Mock & Algorithmic Sprint', 'Inter-Collegiate',
        'CodeForge CP Guild', 'All Cohorts',
        '2026-12-15T14:00:00+05:30', '2026-12-15T19:00:00+05:30',
        'Coding Studio C-101',
        '5-hour ICPC-style simulated contest hosted with visiting teams from COEP, PICT, and IIIT Pune. Official leaderboard & live editorial walkthrough.', 1,
      ],
      [
        'evt_04', 'CAL-2612-04', 'Swiss Grid & Editorial Systems Critique', 'Workshop',
        'Grid & Type Design Studio', 'Turing',
        '2026-12-18T18:00:00+05:30', '2026-12-18T20:00:00+05:30',
        'Design Studio D-104',
        'Hands-on typography, grid modularity, and interactive portfolio teardown session open to all batches.', 0,
      ],
      [
        'evt_05', 'CAL-2612-05', 'Solstice Acoustic Night & Courtyard Market', 'Club Activity',
        'Resonance Music & Culture', 'All Cohorts',
        '2026-12-20T19:00:00+05:30', '2026-12-20T22:00:00+05:30',
        'Central Amphitheatre',
        'End-of-semester unplugged sets, student photography exhibition, and hot chai stalls organized under the new courtyard acoustics charter.', 0,
      ],
      [
        'evt_06', 'CAL-2612-06', 'Zero-to-One Demo Day & Seed Pitch', 'Inter-Collegiate',
        'NST Venture Foundry', 'Ramanujan',
        '2026-12-27T15:00:00+05:30', '2026-12-27T18:30:00+05:30',
        'NST Main Auditorium',
        'Top 8 student startups present live prototypes to alumni angel mentors and campus incubator panel.', 1,
      ],
    ];
    for (const ev of events) {
      insertEvent.run(...ev);
    }

    const insertClub = db.prepare(`
      INSERT INTO clubs (
        id, slug, name, category, batch_focus, lead_name, lead_batch, lead_email,
        member_count, meeting_cadence, annual_goals_json, resource_needs_json, description
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const clubs: Array<[string, string, string, string, string, string, string, string, number, string, string, string, string]> = [
      [
        'clb_01', 'tensor-systems-lab', 'Tensor & Systems Collective', 'AI & Systems Engineering',
        'Ramanujan · Turing · Hopper', 'Vikram Rao', 'Ramanujan', 'vikram.rao@adypu.edu.in',
        84, 'Wednesdays · 19:30 IST · Lab B-201',
        JSON.stringify([
          'Ship 4 open-source campus tools built by cross-batch squads',
          'Host Winter Buildathon 36H with 150+ participants',
          'Publish monthly systems & kernel reading group notes',
        ]),
        JSON.stringify([
          '24-slot lockable steel component cabinet',
          '₹35,000 GPU & edge-SBC hardware pool for student builds',
        ]),
        'Student-run engineering collective exploring distributed systems, applied ML tooling, embedded robotics, and open-source campus software.',
      ],
      [
        'clb_02', 'codeforge-cp-guild', 'CodeForge CP Guild', 'Competitive Programming',
        'Ramanujan · Turing · Hopper', 'Ananya Verma', 'Turing', 'ananya.verma@adypu.edu.in',
        112, 'Saturdays · 15:00 IST · Studio C-101',
        JSON.stringify([
          'Qualify 3 NST squads to ICPC Asia West Regional Finals',
          'Run weekly Hopper peer-mentorship ladders in graph theory & DP',
          'Coordinate inter-collegiate mock contests with Pune universities (COEP, PICT, IIIT-P)',
        ]),
        JSON.stringify([
          'Travel & registration grants for regional onsite rounds',
          'Dedicated silent contest room reservation every Saturday',
        ]),
        'High-rigor algorithmic problem-solving guild preparing NST batches for ICPC, Codeforces rounds, and technical systems interviews.',
      ],
      [
        'clb_03', 'grid-type-studio', 'Grid & Type Design Studio', 'Design & Creative Tech',
        'Turing · Hopper', 'Sana Khan', 'Turing', 'sana.khan@newtonschool.co',
        46, 'Thursdays · 18:00 IST · Studio D-104',
        JSON.stringify([
          'Maintain visual identity & editorial archives for all SRC publications',
          'Run bi-weekly Swiss typography, Framer Motion, and usability critiques',
          'Launch student-designed campus wayfinding & signage proposals',
        ]),
        JSON.stringify([
          'A3 archival plotter access & print budget (₹12,000/sem)',
          '2 calibrated reference monitors for Studio D-104',
        ]),
        'Editorial graphic design, web motion, and product craft collective bridging visual communication with frontend engineering.',
      ],
      [
        'clb_04', 'nst-venture-foundry', 'NST Venture Foundry (E-Cell)', 'Entrepreneurship',
        'Ramanujan · Turing', 'Rohan Das', 'Ramanujan', 'rohan.das@adypu.edu.in',
        68, 'Fridays · 17:30 IST · Seminar 102',
        JSON.stringify([
          'Incubate 8 early student product teams through customer discovery',
          'Host Founders Demo Day with alumni & operator mentors',
          'Establish zero-equity micro-grants (₹15k) for MVP validation',
        ]),
        JSON.stringify([
          'Visitor passes & auditorium booking for Demo Day',
          '₹60,000 prototype micro-grant pool administered with SRC',
        ]),
        'Student entrepreneurship lab connecting technical builders across cohorts with real-world problem discovery, validation sprints, and founder mentorship.',
      ],
      [
        'clb_05', 'resonance-culture', 'Resonance Music & Culture', 'Culture & Performing Arts',
        'All Cohorts', 'Meera Nair', 'Ramanujan', 'meera.nair@adypu.edu.in',
        79, 'Tuesdays · 20:00 IST · Amphitheatre',
        JSON.stringify([
          'Produce 3 acoustic courtyard evenings & annual cultural showcase',
          'Maintain shared rehearsal room booking calendar with quiet-hour compliance',
          'Collaborate with photography & film collectives on campus documentaries',
        ]),
        JSON.stringify([
          'Acoustic drum shield & 2 condenser vocal mics',
          'Weatherproof cable trunks for Amphitheatre events',
        ]),
        'Music, spoken word, theatre, and visual arts community fostering shared campus traditions across Ramanujan, Turing, and Hopper.',
      ],
      [
        'clb_06', 'trailblazers-endurance', 'Trailblazers Endurance & Athletics', 'Sports & Wellbeing',
        'Hopper · Turing', 'Ishaan Patel', 'Hopper', 'ishaan.patel@adypu.edu.in',
        95, 'Tue/Thu/Sun · 06:15 IST · Main Track',
        JSON.stringify([
          'Organize Tri-Batch 5K Dawn Run and Inter-Hostel League',
          'Partner with Student Welfare on campus sports injury first-aid kits',
          'Lead weekend trail & cycling excursions around Charholi, Dighi Hills & Pune',
        ]),
        JSON.stringify([
          'Portable hydration & electrolyte station for dawn tracks',
          'Inter-hostel tournament bibs & timing cones',
        ]),
        'Running, cycling, badminton, and strength community building physical resilience and cross-batch camaraderie outside lecture hours.',
      ],
    ];
    for (const cl of clubs) {
      insertClub.run(...cl);
    }

    const insertProposal = db.prepare(`
      INSERT INTO club_proposals (
        id, proposal_code, club_id, proposal_type, title, summary, requested_resources, proposer_id, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertProposal.run(
      'prp_01', 'PRP-26-08', 'clb_01', 'Collaboration',
      'Open-Source Campus Bus & Mess Menu Live API (Tensor × Design Studio)',
      'Joint 4-week sprint between Tensor & Systems Collective and Grid & Type Studio to expose real-time shuttle GPS telemetry and mess menus via a lightweight web app.',
      'Access to shuttle vendor GPS feed & ₹4,500 server credit', 'usr_stu_5', 'Approved', '2026-11-20T12:00:00Z'
    );
    insertProposal.run(
      'prp_02', 'PRP-26-09', null, 'New Initiative',
      'Civic Tech & Policy Reading Collective',
      'Bi-weekly student seminar examining digital public infrastructure (UPI, ONDC, DPDP Act) and open governance models with guest practitioners.',
      'Seminar Hall 101 bi-weekly slot (6:30–8:00 PM) + ₹2,000 print reading packets', 'usr_stu_6', 'Pending Review', '2026-11-28T16:10:00Z'
    );

    const insertOpp = db.prepare(`
      INSERT INTO opportunities (
        id, opp_code, title, organization, domain, deadline, is_rolling, stipend_or_prize,
        eligibility, apply_url, summary, tags_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const opps: Array<[string, string, string, string, string, string, number, string, string, string, string, string, string]> = [
      [
        'opp_01', 'OPP-26-101', 'Google Summer of Code 2027 Prep Track & Open Source Fellowship',
        'CNCF & Apache Mentor Network', 'Internship', '2026-12-22', 0,
        '₹45,000 / mo stipend eq.', 'Ramanujan & Turing (Open to Hopper contributors)',
        'https://summerofcode.withgoogle.com',
        'Early issue-triage mentorship matching NST students with active Go, Rust, and TypeScript CNCF maintainers ahead of the 2027 cycle.',
        JSON.stringify(['Open Source', 'Systems', 'Remote']), '2026-11-24T09:00:00Z',
      ],
      [
        'opp_02', 'OPP-26-102', 'ETHIndia & Devfolio Campus Frontier Hackathon',
        'Devfolio Partner Network', 'Competition', '2026-12-14', 0,
        '$12,000 Prize Pool + Travel Grants', 'All Cohorts (Teams of 2–4)',
        'https://devfolio.co',
        'National product & cryptography engineering sprint. SRC Travel Pool covers 50% rail fare for shortlisted NST teams.',
        JSON.stringify(['Hackathon', 'Full-Stack', 'Travel Grant']), '2026-11-25T11:30:00Z',
      ],
      [
        'opp_03', 'OPP-26-103', 'Systems & Frontend Engineering Summer Intern 2027',
        'Linear / Vercel Ecosystem Startups (Cohort Partner)', 'Internship', '2026-12-30', 0,
        '₹60,000 / mo + PPO Track', 'Ramanujan & Turing',
        'https://vercel.com/careers',
        '10-week high-ownership engineering internship building developer tools, TypeScript SDKs, and real-time collaborative interfaces.',
        JSON.stringify(['TypeScript', 'Next.js', 'Paid Intern']), '2026-11-26T15:00:00Z',
      ],
      [
        'opp_04', 'OPP-26-104', 'NST Campus Seed Micro-Grant (Zero Equity)',
        'NST Venture Foundry × SRC', 'Entrepreneurship', '2026-12-19', 0,
        '₹25,000 Non-Dilutive Grant', 'All Cohorts (Ramanujan, Turing, Hopper)',
        '#clubs',
        'Prototype funding for student-built software, hardware, or campus service startups validated with 20+ real user interviews.',
        JSON.stringify(['Founder Grant', 'Campus', 'MVP']), '2026-11-27T10:15:00Z',
      ],
      [
        'opp_05', 'OPP-26-105', 'Pune & Charholi Rural STEM & Python Weekend Fellows',
        'ADYPU Civic Outreach', 'Volunteering', '2027-01-10', 1,
        'Official Civic Credit + Transport Provided', 'All Cohorts',
        'https://adypu.edu.in',
        'Teach hands-on Python, logic puzzles, and micro:bit circuits for 4 hours every alternate Saturday at partner schools around Charholi & Lohegaon.',
        JSON.stringify(['Community', 'Teaching', 'Weekend']), '2026-11-28T08:45:00Z',
      ],
      [
        'opp_06', 'OPP-26-106', 'SRC Sub-Committee Lead & Hostel Welfare Ombudsman Intake',
        'NST Student Representative Council', 'Leadership', '2026-12-16', 0,
        'Official SRC Governance Charter Citation', 'Turing & Hopper',
        '#town-hall',
        'Join one of the 4 standing SRC operational taskforces (Mess Audit, Transport SLA, Tech Systems, Cultural Logistics) for Spring 2027.',
        JSON.stringify(['Governance', 'SRC', 'Spring 2027']), '2026-11-29T17:00:00Z',
      ],
    ];
    for (const op of opps) {
      insertOpp.run(...op);
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
