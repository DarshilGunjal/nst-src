import crypto from 'node:crypto';
import { getDb } from '@/lib/server/db';
import { getAuthorAuditHash } from '@/lib/server/auth';
import { broadcastRealtimeEvent } from '@/lib/server/realtime';
import {
  BATCHES,
  ISSUE_DOMAINS,
  ISSUE_STATUSES,
  ISSUE_URGENCIES,
  type Batch,
  type CampusEventDTO,
  type ChangelogEntryDTO,
  type ClubDTO,
  type ClubProposalDTO,
  type EventCategory,
  type IssueCommentDTO,
  type IssueDTO,
  type IssueDomain,
  type IssueStatus,
  type IssueUrgency,
  type OpportunityDTO,
  type OpportunityDomain,
  type PublicUser,
  type TownHallDTO,
  type TownHallQuestionDTO,
} from '@/lib/types';

export interface PortalStats {
  totalIssues: number;
  resolvedIssues: number;
  escalatedIssues: number;
  totalUpvotes: number;
  upcomingTownHalls: number;
  activeClubs: number;
  openOpportunities: number;
  batchCounts: Record<Batch, number>;
}

export function getPortalStats(): PortalStats {
  const db = getDb();
  const issueCounts = db
    .prepare(
      `
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) AS resolved,
        SUM(CASE WHEN status = 'Escalated to NST Management' THEN 1 ELSE 0 END) AS escalated
      FROM issues
      WHERE merged_into_id IS NULL
    `
    )
    .get();

  const upvoteCount = db.prepare('SELECT COUNT(*) AS total FROM issue_upvotes').get();
  const thCount = db
    .prepare("SELECT COUNT(*) AS total FROM town_halls WHERE status = 'Upcoming'")
    .get();
  const clubCount = db.prepare('SELECT COUNT(*) AS total FROM clubs').get();
  const oppCount = db.prepare('SELECT COUNT(*) AS total FROM opportunities').get();

  const batchRows = db
    .prepare(
      `
      SELECT batch, COUNT(*) AS cnt
      FROM issues
      WHERE merged_into_id IS NULL
      GROUP BY batch
    `
    )
    .all();

  const batchCounts: Record<Batch, number> = {
    Ramanujan: 0,
    Turing: 0,
    Hopper: 0,
  };
  for (const r of batchRows) {
    const b = String(r.batch) as Batch;
    if (b in batchCounts) {
      batchCounts[b] = Number(r.cnt);
    }
  }

  return {
    totalIssues: Number(issueCounts?.total ?? 0),
    resolvedIssues: Number(issueCounts?.resolved ?? 0),
    escalatedIssues: Number(issueCounts?.escalated ?? 0),
    totalUpvotes: Number(upvoteCount?.total ?? 0),
    upcomingTownHalls: Number(thCount?.total ?? 0),
    activeClubs: Number(clubCount?.total ?? 0),
    openOpportunities: Number(oppCount?.total ?? 0),
    batchCounts,
  };
}

function getCommentsForIssues(issueIds: string[]): Map<string, IssueCommentDTO[]> {
  const map = new Map<string, IssueCommentDTO[]>();
  if (issueIds.length === 0) return map;

  const db = getDb();
  const placeholders = issueIds.map(() => '?').join(',');
  const rows = db
    .prepare(
      `
      SELECT
        c.id, c.issue_id, c.is_anonymous, c.body, c.created_at,
        u.name, u.batch, u.role, u.portfolio_title
      FROM issue_comments c
      JOIN users u ON u.id = c.user_id
      WHERE c.issue_id IN (${placeholders})
      ORDER BY c.created_at ASC
    `
    )
    .all(...issueIds);

  for (const r of rows) {
    const issueId = String(r.issue_id);
    const isAnon = Number(r.is_anonymous) === 1;
    const role = r.role === 'src_admin' ? 'src_admin' : 'student';
    const authorDisplay = isAnon
      ? 'Anonymous (Verified NST)'
      : role === 'src_admin' && r.portfolio_title
        ? `${String(r.name)} · ${String(r.portfolio_title)}`
        : `${String(r.name)} · ${String(r.batch)}`;

    const list = map.get(issueId) ?? [];
    list.push({
      id: String(r.id),
      issueId,
      authorDisplay,
      authorRole: role,
      body: String(r.body),
      createdAt: String(r.created_at),
    });
    map.set(issueId, list);
  }
  return map;
}

export function listIssues(options?: {
  domain?: string;
  batch?: string;
  status?: string;
  search?: string;
  sort?: 'upvotes' | 'newest';
  currentUserId?: string | null;
  includeMerged?: boolean;
}): IssueDTO[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (!options?.includeMerged) {
    clauses.push('i.merged_into_id IS NULL');
  }
  if (options?.domain && options.domain !== 'All') {
    clauses.push('i.domain = ?');
    params.push(options.domain);
  }
  if (options?.batch && options.batch !== 'All') {
    clauses.push('i.batch = ?');
    params.push(options.batch);
  }
  if (options?.status && options.status !== 'All') {
    clauses.push('i.status = ?');
    params.push(options.status);
  }
  if (options?.search && options.search.trim()) {
    const q = `%${options.search.trim().toLowerCase()}%`;
    clauses.push(
      '(LOWER(i.title) LIKE ? OR LOWER(i.description) LIKE ? OR LOWER(i.ticket_code) LIKE ? OR LOWER(i.sub_category) LIKE ?)'
    );
    params.push(q, q, q, q);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const orderSql =
    options?.sort === 'newest'
      ? 'ORDER BY i.created_at DESC'
      : 'ORDER BY upvotes DESC, i.created_at DESC';

  const currentUserId = options?.currentUserId ?? '';

  const rows = db
    .prepare(
      `
      SELECT
        i.*,
        author.name AS author_name,
        author.batch AS author_batch,
        admin.name AS admin_responder_name,
        admin.portfolio_title AS admin_responder_role,
        parent.ticket_code AS merged_into_ticket_code,
        (SELECT COUNT(*) FROM issue_upvotes u WHERE u.issue_id = i.id) AS upvotes,
        (SELECT COUNT(*) FROM issue_upvotes u2 WHERE u2.issue_id = i.id AND u2.user_id = ?) AS has_upvoted,
        (SELECT COUNT(*) FROM issues child WHERE child.merged_into_id = i.id) AS merged_count
      FROM issues i
      JOIN users author ON author.id = i.author_user_id
      LEFT JOIN users admin ON admin.id = i.admin_responder_id
      LEFT JOIN issues parent ON parent.id = i.merged_into_id
      ${whereSql}
      ${orderSql}
    `
    )
    .all(currentUserId, ...params);

  const issueIds = rows.map((r) => String(r.id));
  const commentsMap = getCommentsForIssues(issueIds);

  return rows.map((r) => {
    const isAnon = Number(r.is_anonymous) === 1;
    const authorUserId = String(r.author_user_id);
    return {
      id: String(r.id),
      ticketCode: String(r.ticket_code),
      title: String(r.title),
      description: String(r.description),
      domain: String(r.domain) as IssueDomain,
      subCategory: String(r.sub_category),
      batch: String(r.batch) as Batch,
      locationTag: r.location_tag ? String(r.location_tag) : null,
      urgency: String(r.urgency) as IssueUrgency,
      status: String(r.status) as IssueStatus,
      isAnonymous: isAnon,
      // Strict backend privacy: never expose author name/email publicly when anonymous
      authorDisplay: isAnon
        ? 'Anonymous (Verified NST)'
        : `${String(r.author_name)} · ${String(r.author_batch)}`,
      authorAuditHash: `NST-${getAuthorAuditHash(authorUserId)}`,
      isOwner: Boolean(currentUserId && authorUserId === currentUserId),
      upvotes: Number(r.upvotes ?? 0),
      hasUpvoted: Number(r.has_upvoted ?? 0) > 0,
      mergedIntoId: r.merged_into_id ? String(r.merged_into_id) : null,
      mergedIntoTicketCode: r.merged_into_ticket_code
        ? String(r.merged_into_ticket_code)
        : null,
      mergedCount: Number(r.merged_count ?? 0),
      adminResponse: r.admin_response ? String(r.admin_response) : null,
      adminResponderName: r.admin_responder_name
        ? String(r.admin_responder_name)
        : null,
      adminResponderRole: r.admin_responder_role
        ? String(r.admin_responder_role)
        : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      comments: commentsMap.get(String(r.id)) ?? [],
    };
  });
}

export function getIssueById(issueId: string, currentUserId?: string | null): IssueDTO | null {
  const all = listIssues({ currentUserId, includeMerged: true });
  return all.find((item) => item.id === issueId) ?? null;
}

export function createIssue(
  user: PublicUser,
  input: {
    title: string;
    description: string;
    domain: IssueDomain;
    subCategory: string;
    batch: Batch;
    locationTag?: string;
    urgency: IssueUrgency;
    isAnonymous: boolean;
  }
): IssueDTO {
  if (!ISSUE_DOMAINS.includes(input.domain)) {
    throw new Error('Invalid SRC issue domain.');
  }
  if (!BATCHES.includes(input.batch)) {
    throw new Error('Invalid cohort batch.');
  }
  if (!ISSUE_URGENCIES.includes(input.urgency)) {
    throw new Error('Invalid urgency tier.');
  }

  const title = input.title.trim();
  const description = input.description.trim();
  if (title.length < 6 || description.length < 15) {
    throw new Error('Please provide a clear title and detailed description.');
  }

  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM issues').get();
  const nextNum = 41 + Number(countRow?.cnt ?? 0);
  const ticketCode = `SRC-26-${String(nextNum).padStart(3, '0')}`;
  const id = `iss_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE TRANSACTION;');
  try {
    db.prepare(
      `
      INSERT INTO issues (
        id, ticket_code, title, description, domain, sub_category, batch, location_tag,
        urgency, status, is_anonymous, author_user_id, merged_into_id, admin_response,
        admin_responder_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Submitted', ?, ?, NULL, NULL, NULL, ?, ?)
    `
    ).run(
      id,
      ticketCode,
      title,
      description,
      input.domain,
      input.subCategory.trim() || 'General',
      input.batch,
      input.locationTag?.trim() || null,
      input.urgency,
      input.isAnonymous ? 1 : 0,
      user.id,
      now,
      now
    );

    // Author automatically starts with 1 upvote
    db.prepare(
      'INSERT INTO issue_upvotes (issue_id, user_id, created_at) VALUES (?, ?, ?)'
    ).run(id, user.id, now);

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  const created = getIssueById(id, user.id);
  if (!created) throw new Error('Failed to load created ticket.');

  broadcastRealtimeEvent('issue:created', {
    issueId: created.id,
    ticketCode: created.ticketCode,
    domain: created.domain,
    batch: created.batch,
  });

  return created;
}

export function toggleIssueUpvote(
  issueId: string,
  userId: string
): { issueId: string; upvotes: number; hasUpvoted: boolean } {
  const db = getDb();
  const target = db.prepare('SELECT id, merged_into_id FROM issues WHERE id = ?').get(issueId);
  if (!target) {
    throw new Error('Ticket not found.');
  }
  const effectiveId = target.merged_into_id ? String(target.merged_into_id) : issueId;

  const existing = db
    .prepare('SELECT 1 FROM issue_upvotes WHERE issue_id = ? AND user_id = ?')
    .get(effectiveId, userId);

  let hasUpvoted = false;
  if (existing) {
    db.prepare('DELETE FROM issue_upvotes WHERE issue_id = ? AND user_id = ?').run(
      effectiveId,
      userId
    );
    hasUpvoted = false;
  } else {
    db.prepare(
      'INSERT INTO issue_upvotes (issue_id, user_id, created_at) VALUES (?, ?, ?)'
    ).run(effectiveId, userId, new Date().toISOString());
    hasUpvoted = true;
  }

  const row = db
    .prepare('SELECT COUNT(*) AS cnt FROM issue_upvotes WHERE issue_id = ?')
    .get(effectiveId);
  const upvotes = Number(row?.cnt ?? 0);

  broadcastRealtimeEvent('issue:upvoted', {
    issueId: effectiveId,
    upvotes,
  });

  return { issueId: effectiveId, upvotes, hasUpvoted };
}

export function updateIssueStatusAndResponse(
  issueId: string,
  adminUser: PublicUser,
  input: {
    status?: IssueStatus;
    adminResponse?: string;
  }
): IssueDTO {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM issues WHERE id = ?').get(issueId);
  if (!existing) {
    throw new Error('Issue not found.');
  }

  const nextStatus = input.status ?? (String(existing.status) as IssueStatus);
  if (!ISSUE_STATUSES.includes(nextStatus)) {
    throw new Error('Invalid status transition.');
  }

  const nextResponse =
    input.adminResponse !== undefined
      ? input.adminResponse.trim() || null
      : existing.admin_response
        ? String(existing.admin_response)
        : null;

  const now = new Date().toISOString();
  db.prepare(
    `
    UPDATE issues
    SET status = ?, admin_response = ?, admin_responder_id = ?, updated_at = ?
    WHERE id = ?
  `
  ).run(nextStatus, nextResponse, adminUser.id, now, issueId);

  const updated = getIssueById(issueId, adminUser.id);
  if (!updated) throw new Error('Unable to read updated issue.');

  broadcastRealtimeEvent('issue:updated', {
    issueId: updated.id,
    ticketCode: updated.ticketCode,
    status: updated.status,
  });

  return updated;
}

export function addIssueComment(
  issueId: string,
  user: PublicUser,
  input: { body: string; isAnonymous: boolean }
): IssueCommentDTO {
  const body = input.body.trim();
  if (body.length < 3) {
    throw new Error('Comment cannot be empty.');
  }
  const db = getDb();
  const exists = db.prepare('SELECT id FROM issues WHERE id = ?').get(issueId);
  if (!exists) throw new Error('Issue not found.');

  const id = `cmt_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const isAnon = user.role === 'src_admin' ? false : input.isAnonymous;

  db.prepare(
    `
    INSERT INTO issue_comments (id, issue_id, user_id, is_anonymous, body, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `
  ).run(id, issueId, user.id, isAnon ? 1 : 0, body, now);

  db.prepare('UPDATE issues SET updated_at = ? WHERE id = ?').run(now, issueId);

  broadcastRealtimeEvent('issue:commented', { issueId });

  return {
    id,
    issueId,
    authorDisplay: isAnon
      ? 'Anonymous (Verified NST)'
      : user.role === 'src_admin' && user.portfolioTitle
        ? `${user.name} · ${user.portfolioTitle}`
        : `${user.name} · ${user.batch}`,
    authorRole: user.role,
    body,
    createdAt: now,
  };
}

export function mergeDuplicateIssues(
  canonicalId: string,
  duplicateIds: string[],
  adminUser: PublicUser,
  mergeNote?: string
): IssueDTO {
  const uniqueDupes = Array.from(new Set(duplicateIds)).filter(
    (id) => id !== canonicalId
  );
  if (uniqueDupes.length === 0) {
    throw new Error('Select at least one duplicate ticket to merge.');
  }

  const db = getDb();
  const canonical = db.prepare('SELECT * FROM issues WHERE id = ?').get(canonicalId);
  if (!canonical) throw new Error('Canonical ticket not found.');
  if (canonical.merged_into_id) {
    throw new Error('Canonical ticket cannot itself be a merged duplicate.');
  }

  const now = new Date().toISOString();
  const mergedCodes: string[] = [];

  db.exec('BEGIN IMMEDIATE TRANSACTION;');
  try {
    const insertVote = db.prepare(
      'INSERT OR IGNORE INTO issue_upvotes (issue_id, user_id, created_at) VALUES (?, ?, ?)'
    );

    for (const dupId of uniqueDupes) {
      const dup = db.prepare('SELECT id, ticket_code, merged_into_id FROM issues WHERE id = ?').get(dupId);
      if (!dup || dup.merged_into_id) continue;

      mergedCodes.push(String(dup.ticket_code));

      // Transfer unique upvotes without double-counting the same NST voter
      const voterRows = db
        .prepare('SELECT user_id FROM issue_upvotes WHERE issue_id = ?')
        .all(dupId);
      for (const vr of voterRows) {
        insertVote.run(canonicalId, String(vr.user_id), now);
      }

      db.prepare(
        `
        UPDATE issues
        SET merged_into_id = ?,
            status = 'Resolved',
            admin_response = ?,
            admin_responder_id = ?,
            updated_at = ?
        WHERE id = ?
      `
      ).run(
        canonicalId,
        `Merged into canonical ticket ${String(canonical.ticket_code)} by ${adminUser.name} (${adminUser.portfolioTitle ?? 'SRC Admin'}). All unique upvotes consolidated.`,
        adminUser.id,
        now,
        dupId
      );
    }

    if (mergedCodes.length > 0) {
      const existingResp = canonical.admin_response
        ? String(canonical.admin_response)
        : '';
      const appendNote = `Consolidated duplicate reports [${mergedCodes.join(', ')}]${mergeNote?.trim() ? ` — ${mergeNote.trim()}` : ''}.`;
      const combinedResponse = existingResp
        ? `${existingResp}\n\n${appendNote}`
        : appendNote;

      db.prepare(
        `
        UPDATE issues
        SET admin_response = ?, admin_responder_id = ?, updated_at = ?
        WHERE id = ?
      `
      ).run(combinedResponse, adminUser.id, now, canonicalId);
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  const updated = getIssueById(canonicalId, adminUser.id);
  if (!updated) throw new Error('Unable to load merged ticket.');

  broadcastRealtimeEvent('issue:merged', {
    canonicalId,
    mergedIds: uniqueDupes,
  });

  return updated;
}

export function listTownHalls(): TownHallDTO[] {
  const db = getDb();
  const halls = db
    .prepare('SELECT * FROM town_halls ORDER BY scheduled_at DESC')
    .all();
  const questionRows = db
    .prepare(
      `
      SELECT q.*, u.name, u.batch
      FROM town_hall_questions q
      JOIN users u ON u.id = q.user_id
      ORDER BY q.upvotes DESC, q.created_at DESC
    `
    )
    .all();

  const qMap = new Map<string, TownHallQuestionDTO[]>();
  for (const r of questionRows) {
    const thId = String(r.town_hall_id);
    const list = qMap.get(thId) ?? [];
    list.push({
      id: String(r.id),
      townHallId: thId,
      authorDisplay: `${String(r.name)} · ${String(r.batch)}`,
      batch: String(r.batch) as Batch,
      question: String(r.question),
      status: r.status === 'Addressed' ? 'Addressed' : 'Queued',
      upvotes: Number(r.upvotes ?? 1),
      createdAt: String(r.created_at),
    });
    qMap.set(thId, list);
  }

  return halls.map((h) => ({
    id: String(h.id),
    sessionCode: String(h.session_code),
    title: String(h.title),
    scheduledAt: String(h.scheduled_at),
    venue: String(h.venue),
    status: h.status === 'Upcoming' ? 'Upcoming' : 'Completed',
    agenda: JSON.parse(String(h.agenda_json)) as string[],
    minutesTitle: h.minutes_title ? String(h.minutes_title) : null,
    minutesSummary: h.minutes_summary ? String(h.minutes_summary) : null,
    attendeeCount: Number(h.attendee_count ?? 0),
    questions: qMap.get(String(h.id)) ?? [],
  }));
}

export function submitTownHallQuestion(
  townHallId: string,
  user: PublicUser,
  questionInput: string
): TownHallQuestionDTO {
  const question = questionInput.trim();
  if (question.length < 8) {
    throw new Error('Please enter a full question (minimum 8 characters).');
  }
  const db = getDb();
  const th = db.prepare('SELECT id FROM town_halls WHERE id = ?').get(townHallId);
  if (!th) throw new Error('Town hall session not found.');

  const id = `thq_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  db.prepare(
    `
    INSERT INTO town_hall_questions (id, town_hall_id, user_id, question, status, upvotes, created_at)
    VALUES (?, ?, ?, ?, 'Queued', 1, ?)
  `
  ).run(id, townHallId, user.id, question, now);

  broadcastRealtimeEvent('townhall:question', { townHallId, id });

  return {
    id,
    townHallId,
    authorDisplay: `${user.name} · ${user.batch}`,
    batch: user.batch,
    question,
    status: 'Queued',
    upvotes: 1,
    createdAt: now,
  };
}

export function updateTownHallQuestionStatus(
  questionId: string,
  status: 'Queued' | 'Addressed'
): void {
  const db = getDb();
  db.prepare('UPDATE town_hall_questions SET status = ? WHERE id = ?').run(
    status,
    questionId
  );
  broadcastRealtimeEvent('townhall:question', { questionId, status });
}

export function getTownHallMinutesDocument(townHallId: string): {
  filename: string;
  content: string;
} | null {
  const row = getDb()
    .prepare('SELECT session_code, minutes_body FROM town_halls WHERE id = ?')
    .get(townHallId);
  if (!row || !row.minutes_body) return null;
  return {
    filename: `NST-SRC-${String(row.session_code)}-Minutes.md`,
    content: String(row.minutes_body),
  };
}

export function listChangelog(): ChangelogEntryDTO[] {
  const rows = getDb()
    .prepare('SELECT * FROM changelog_entries ORDER BY effective_date DESC, id DESC')
    .all();
  return rows.map((r) => ({
    id: String(r.id),
    changelogCode: String(r.changelog_code),
    youSaid: String(r.you_said),
    weDid: String(r.we_did),
    domain: String(r.domain) as IssueDomain,
    impactMetric: String(r.impact_metric),
    linkedTicketsCount: Number(r.linked_tickets_count ?? 1),
    publishedBy: String(r.published_by),
    effectiveDate: String(r.effective_date),
  }));
}

export function createChangelogEntry(
  adminUser: PublicUser,
  input: {
    youSaid: string;
    weDid: string;
    domain: IssueDomain;
    impactMetric: string;
    linkedTicketsCount: number;
  }
): ChangelogEntryDTO {
  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM changelog_entries').get();
  const code = `YSWD-${String(10 + Number(countRow?.cnt ?? 0)).padStart(3, '0')}`;
  const id = `chg_${crypto.randomBytes(6).toString('hex')}`;
  const effectiveDate = new Date().toISOString().slice(0, 10);
  const publishedBy = `${adminUser.name} · ${adminUser.portfolioTitle ?? 'SRC Rep'}`;

  db.prepare(
    `
    INSERT INTO changelog_entries (
      id, changelog_code, you_said, we_did, domain, impact_metric, linked_tickets_count, published_by, effective_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `
  ).run(
    id,
    code,
    input.youSaid.trim(),
    input.weDid.trim(),
    input.domain,
    input.impactMetric.trim(),
    Math.max(1, input.linkedTicketsCount || 1),
    publishedBy,
    effectiveDate
  );

  const created: ChangelogEntryDTO = {
    id,
    changelogCode: code,
    youSaid: input.youSaid.trim(),
    weDid: input.weDid.trim(),
    domain: input.domain,
    impactMetric: input.impactMetric.trim(),
    linkedTicketsCount: Math.max(1, input.linkedTicketsCount || 1),
    publishedBy,
    effectiveDate,
  };
  broadcastRealtimeEvent('changelog:created', { id: created.id });
  return created;
}

export function listEvents(currentUserId?: string | null): CampusEventDTO[] {
  const db = getDb();
  const uid = currentUserId ?? '';
  const rows = db
    .prepare(
      `
      SELECT
        e.*,
        (SELECT COUNT(*) FROM event_rsvps r WHERE r.event_id = e.id) AS rsvp_count,
        (SELECT COUNT(*) FROM event_rsvps r2 WHERE r2.event_id = e.id AND r2.user_id = ?) AS has_rsvped
      FROM campus_events e
      ORDER BY e.start_at ASC
    `
    )
    .all(uid);

  return rows.map((r) => ({
    id: String(r.id),
    eventCode: String(r.event_code),
    title: String(r.title),
    category: String(r.category) as EventCategory,
    organizer: String(r.organizer),
    batchScope: String(r.batch_scope) as Batch | 'All Cohorts',
    startAt: String(r.start_at),
    endAt: String(r.end_at),
    venue: String(r.venue),
    description: String(r.description),
    rsvpCount: Number(r.rsvp_count ?? 0) + 18,
    hasRsvped: Number(r.has_rsvped ?? 0) > 0,
    registrationRequired: Number(r.registration_required) === 1,
  }));
}

export function toggleEventRsvp(
  eventId: string,
  userId: string
): { eventId: string; rsvpCount: number; hasRsvped: boolean } {
  const db = getDb();
  const exists = db.prepare('SELECT id FROM campus_events WHERE id = ?').get(eventId);
  if (!exists) throw new Error('Event not found.');

  const existing = db
    .prepare('SELECT 1 FROM event_rsvps WHERE event_id = ? AND user_id = ?')
    .get(eventId, userId);

  let hasRsvped = false;
  if (existing) {
    db.prepare('DELETE FROM event_rsvps WHERE event_id = ? AND user_id = ?').run(
      eventId,
      userId
    );
  } else {
    db.prepare(
      'INSERT INTO event_rsvps (event_id, user_id, created_at) VALUES (?, ?, ?)'
    ).run(eventId, userId, new Date().toISOString());
    hasRsvped = true;
  }

  const row = db
    .prepare('SELECT COUNT(*) AS cnt FROM event_rsvps WHERE event_id = ?')
    .get(eventId);
  const rsvpCount = Number(row?.cnt ?? 0) + 18;
  broadcastRealtimeEvent('event:rsvp', { eventId, rsvpCount });
  return { eventId, rsvpCount, hasRsvped };
}

export function createCampusEvent(input: {
  title: string;
  category: EventCategory;
  organizer: string;
  batchScope: Batch | 'All Cohorts';
  startAt: string;
  endAt: string;
  venue: string;
  description: string;
  registrationRequired: boolean;
}): CampusEventDTO {
  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM campus_events').get();
  const eventCode = `CAL-2612-${String(1 + Number(countRow?.cnt ?? 0)).padStart(2, '0')}`;
  const id = `evt_${crypto.randomBytes(6).toString('hex')}`;

  db.prepare(
    `
    INSERT INTO campus_events (
      id, event_code, title, category, organizer, batch_scope, start_at, end_at, venue, description, registration_required
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `
  ).run(
    id,
    eventCode,
    input.title.trim(),
    input.category,
    input.organizer.trim(),
    input.batchScope,
    input.startAt,
    input.endAt || input.startAt,
    input.venue.trim(),
    input.description.trim(),
    input.registrationRequired ? 1 : 0
  );

  const created: CampusEventDTO = {
    id,
    eventCode,
    title: input.title.trim(),
    category: input.category,
    organizer: input.organizer.trim(),
    batchScope: input.batchScope,
    startAt: input.startAt,
    endAt: input.endAt || input.startAt,
    venue: input.venue.trim(),
    description: input.description.trim(),
    rsvpCount: 18,
    hasRsvped: false,
    registrationRequired: input.registrationRequired,
  };
  broadcastRealtimeEvent('event:created', { id: created.id, title: created.title });
  return created;
}

export function listClubs(): ClubDTO[] {
  const rows = getDb().prepare('SELECT * FROM clubs ORDER BY member_count DESC').all();
  return rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    category: String(r.category),
    batchFocus: String(r.batch_focus),
    leadName: String(r.lead_name),
    leadBatch: String(r.lead_batch) as Batch,
    leadEmail: String(r.lead_email),
    memberCount: Number(r.member_count ?? 0),
    meetingCadence: String(r.meeting_cadence),
    annualGoals: JSON.parse(String(r.annual_goals_json)) as string[],
    resourceNeeds: JSON.parse(String(r.resource_needs_json)) as string[],
    description: String(r.description),
  }));
}

export function listClubProposals(): ClubProposalDTO[] {
  const rows = getDb()
    .prepare(
      `
      SELECT p.*, c.name AS club_name, u.name AS proposer_name, u.batch AS proposer_batch
      FROM club_proposals p
      LEFT JOIN clubs c ON c.id = p.club_id
      JOIN users u ON u.id = p.proposer_id
      ORDER BY p.created_at DESC
    `
    )
    .all();

  return rows.map((r) => ({
    id: String(r.id),
    proposalCode: String(r.proposal_code),
    clubId: r.club_id ? String(r.club_id) : null,
    clubName: r.club_name ? String(r.club_name) : null,
    proposalType: String(r.proposal_type) as ClubProposalDTO['proposalType'],
    title: String(r.title),
    summary: String(r.summary),
    requestedResources: String(r.requested_resources),
    proposerName: String(r.proposer_name),
    proposerBatch: String(r.proposer_batch) as Batch,
    status: String(r.status) as ClubProposalDTO['status'],
    createdAt: String(r.created_at),
  }));
}

export function createClubProposal(
  user: PublicUser,
  input: {
    clubId?: string | null;
    proposalType: ClubProposalDTO['proposalType'];
    title: string;
    summary: string;
    requestedResources: string;
  }
): ClubProposalDTO {
  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM club_proposals').get();
  const proposalCode = `PRP-26-${String(8 + Number(countRow?.cnt ?? 0)).padStart(2, '0')}`;
  const id = `prp_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();

  db.prepare(
    `
    INSERT INTO club_proposals (
      id, proposal_code, club_id, proposal_type, title, summary, requested_resources, proposer_id, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending Review', ?)
  `
  ).run(
    id,
    proposalCode,
    input.clubId || null,
    input.proposalType,
    input.title.trim(),
    input.summary.trim(),
    input.requestedResources.trim() || 'None specified',
    user.id,
    now
  );

  const clubRow = input.clubId
    ? db.prepare('SELECT name FROM clubs WHERE id = ?').get(input.clubId)
    : undefined;

  const created: ClubProposalDTO = {
    id,
    proposalCode,
    clubId: input.clubId || null,
    clubName: clubRow?.name ? String(clubRow.name) : null,
    proposalType: input.proposalType,
    title: input.title.trim(),
    summary: input.summary.trim(),
    requestedResources: input.requestedResources.trim() || 'None specified',
    proposerName: user.name,
    proposerBatch: user.batch,
    status: 'Pending Review',
    createdAt: now,
  };

  broadcastRealtimeEvent('proposal:updated', { id: created.id });
  return created;
}

export function updateClubProposalStatus(
  proposalId: string,
  status: ClubProposalDTO['status']
): void {
  getDb()
    .prepare('UPDATE club_proposals SET status = ? WHERE id = ?')
    .run(status, proposalId);
  broadcastRealtimeEvent('proposal:updated', { id: proposalId, status });
}

export function listOpportunities(currentUserId?: string | null): OpportunityDTO[] {
  const db = getDb();
  const uid = currentUserId ?? '';
  const rows = db
    .prepare(
      `
      SELECT
        o.*,
        (SELECT COUNT(*) FROM opportunity_bookmarks b WHERE b.opportunity_id = o.id) AS bookmark_count,
        (SELECT COUNT(*) FROM opportunity_bookmarks b2 WHERE b2.opportunity_id = o.id AND b2.user_id = ?) AS has_bookmarked
      FROM opportunities o
      ORDER BY o.is_rolling ASC, o.deadline ASC
    `
    )
    .all(uid);

  return rows.map((r) => ({
    id: String(r.id),
    oppCode: String(r.opp_code),
    title: String(r.title),
    organization: String(r.organization),
    domain: String(r.domain) as OpportunityDomain,
    deadline: String(r.deadline),
    isRolling: Number(r.is_rolling) === 1,
    stipendOrPrize: String(r.stipend_or_prize),
    eligibility: String(r.eligibility),
    applyUrl: String(r.apply_url),
    summary: String(r.summary),
    tags: JSON.parse(String(r.tags_json)) as string[],
    bookmarkCount: Number(r.bookmark_count ?? 0) + 12,
    hasBookmarked: Number(r.has_bookmarked ?? 0) > 0,
    createdAt: String(r.created_at),
  }));
}

export function toggleOpportunityBookmark(
  oppId: string,
  userId: string
): { opportunityId: string; bookmarkCount: number; hasBookmarked: boolean } {
  const db = getDb();
  const exists = db.prepare('SELECT id FROM opportunities WHERE id = ?').get(oppId);
  if (!exists) throw new Error('Opportunity not found.');

  const existing = db
    .prepare('SELECT 1 FROM opportunity_bookmarks WHERE opportunity_id = ? AND user_id = ?')
    .get(oppId, userId);

  let hasBookmarked = false;
  if (existing) {
    db.prepare(
      'DELETE FROM opportunity_bookmarks WHERE opportunity_id = ? AND user_id = ?'
    ).run(oppId, userId);
  } else {
    db.prepare(
      'INSERT INTO opportunity_bookmarks (opportunity_id, user_id, created_at) VALUES (?, ?, ?)'
    ).run(oppId, userId, new Date().toISOString());
    hasBookmarked = true;
  }

  const row = db
    .prepare('SELECT COUNT(*) AS cnt FROM opportunity_bookmarks WHERE opportunity_id = ?')
    .get(oppId);
  return {
    opportunityId: oppId,
    bookmarkCount: Number(row?.cnt ?? 0) + 12,
    hasBookmarked,
  };
}

export function createOpportunity(input: {
  title: string;
  organization: string;
  domain: OpportunityDomain;
  deadline: string;
  isRolling: boolean;
  stipendOrPrize: string;
  eligibility: string;
  applyUrl: string;
  summary: string;
  tags: string[];
}): OpportunityDTO {
  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM opportunities').get();
  const oppCode = `OPP-26-${String(101 + Number(countRow?.cnt ?? 0))}`;
  const id = `opp_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();

  db.prepare(
    `
    INSERT INTO opportunities (
      id, opp_code, title, organization, domain, deadline, is_rolling, stipend_or_prize,
      eligibility, apply_url, summary, tags_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `
  ).run(
    id,
    oppCode,
    input.title.trim(),
    input.organization.trim(),
    input.domain,
    input.deadline,
    input.isRolling ? 1 : 0,
    input.stipendOrPrize.trim(),
    input.eligibility.trim(),
    input.applyUrl.trim() || 'https://newtonschool.co',
    input.summary.trim(),
    JSON.stringify(input.tags),
    now
  );

  const created: OpportunityDTO = {
    id,
    oppCode,
    title: input.title.trim(),
    organization: input.organization.trim(),
    domain: input.domain,
    deadline: input.deadline,
    isRolling: input.isRolling,
    stipendOrPrize: input.stipendOrPrize.trim(),
    eligibility: input.eligibility.trim(),
    applyUrl: input.applyUrl.trim() || 'https://newtonschool.co',
    summary: input.summary.trim(),
    tags: input.tags,
    bookmarkCount: 12,
    hasBookmarked: false,
    createdAt: now,
  };
  broadcastRealtimeEvent('opportunity:created', { id: created.id, title: created.title });
  return created;
}
