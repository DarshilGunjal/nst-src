'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  GitMerge,
  Lock,
  Megaphone,
  PlusCircle,
  Shield,
  Sparkles,
} from 'lucide-react';
import { usePortal } from '@/components/shell/PortalContext';
import {
  BATCHES,
  EVENT_CATEGORIES,
  ISSUE_DOMAINS,
  ISSUE_STATUSES,
  OPPORTUNITY_DOMAINS,
  type Batch,
  type ClubProposalDTO,
  type EventCategory,
  type IssueDTO,
  type IssueDomain,
  type IssueStatus,
  type OpportunityDomain,
  type TownHallDTO,
} from '@/lib/types';

export function AdminConsole({
  initialIssues,
  initialProposals,
  initialTownHalls,
}: {
  initialIssues: IssueDTO[];
  initialProposals: ClubProposalDTO[];
  initialTownHalls: TownHallDTO[];
}) {
  const { user, openAuthModal, subscribeRealtime, pushToast } = usePortal();

  const [tab, setTab] = useState<'triage' | 'merge' | 'publish' | 'reviews'>(
    'triage'
  );
  const [issues, setIssues] = useState<IssueDTO[]>(initialIssues);
  const [proposals, setProposals] =
    useState<ClubProposalDTO[]>(initialProposals);
  const [townHalls, setTownHalls] = useState<TownHallDTO[]>(initialTownHalls);

  // Triage form state
  const [selectedIssueId, setSelectedIssueId] = useState<string>(
    initialIssues[0]?.id ?? ''
  );
  const [editStatus, setEditStatus] = useState<IssueStatus>(
    initialIssues[0]?.status ?? 'Submitted'
  );
  const [editResponse, setEditResponse] = useState<string>(
    initialIssues[0]?.adminResponse ?? ''
  );
  const [savingTriage, setSavingTriage] = useState(false);

  // Merge state
  const [canonicalId, setCanonicalId] = useState<string>(
    initialIssues[0]?.id ?? ''
  );
  const [duplicateIds, setDuplicateIds] = useState<string[]>([]);
  const [mergeNote, setMergeNote] = useState('');
  const [merging, setMerging] = useState(false);

  // Publish forms state
  const [eventTitle, setEventTitle] = useState('');
  const [eventCategory, setEventCategory] =
    useState<EventCategory>('Club Activity');
  const [eventOrganizer, setEventOrganizer] = useState(
    'Student Representative Council'
  );
  const [eventBatch, setEventBatch] = useState<Batch | 'All Cohorts'>(
    'All Cohorts'
  );
  const [eventDate, setEventDate] = useState('2026-12-22T18:00');
  const [eventVenue, setEventVenue] = useState('');
  const [eventDesc, setEventDesc] = useState('');

  const [oppTitle, setOppTitle] = useState('');
  const [oppOrg, setOppOrg] = useState('');
  const [oppDomain, setOppDomain] =
    useState<OpportunityDomain>('Competition');
  const [oppDeadline, setOppDeadline] = useState('2026-12-28');
  const [oppReward, setOppReward] = useState('');
  const [oppEligibility, setOppEligibility] = useState('All Cohorts');
  const [oppUrl, setOppUrl] = useState('https://devfolio.co');
  const [oppSummary, setOppSummary] = useState('');

  const [chgYouSaid, setChgYouSaid] = useState('');
  const [chgWeDid, setChgWeDid] = useState('');
  const [chgDomain, setChgDomain] = useState<IssueDomain>(
    'Student Experience & Welfare'
  );
  const [chgMetric, setChgMetric] = useState('');
  const [chgCount, setChgCount] = useState(5);

  const reloadAll = useCallback(async () => {
    const [issRes, prpRes, thRes] = await Promise.all([
      fetch('/api/issues?includeMerged=false', { cache: 'no-store' }),
      fetch('/api/clubs/proposals', { cache: 'no-store' }),
      fetch('/api/town-halls', { cache: 'no-store' }),
    ]);
    if (issRes.ok) {
      const d = (await issRes.json()) as { issues: IssueDTO[] };
      setIssues(d.issues);
    }
    if (prpRes.ok) {
      const d = (await prpRes.json()) as { proposals: ClubProposalDTO[] };
      setProposals(d.proposals);
    }
    if (thRes.ok) {
      const d = (await thRes.json()) as { townHalls: TownHallDTO[] };
      setTownHalls(d.townHalls);
    }
  }, []);

  useEffect(() => {
    return subscribeRealtime(() => {
      void reloadAll();
    });
  }, [subscribeRealtime, reloadAll]);

  const activeIssue = issues.find((i) => i.id === selectedIssueId) ?? issues[0];

  const handleSelectIssue = (iss: IssueDTO) => {
    setSelectedIssueId(iss.id);
    setEditStatus(iss.status);
    setEditResponse(iss.adminResponse ?? '');
  };

  if (!user || user.role !== 'src_admin') {
    return (
      <div className="max-w-2xl mx-auto my-8 border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 border border-[var(--border-strong)] bg-[var(--accent)] text-[var(--accent-ink)] flex items-center justify-center">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent)]">
              06 / PROTECTED ROUTE · HTTP 403 GUARDED
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              SRC Elected Representatives Only
            </h1>
          </div>
        </div>

        <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
          {user
            ? `You are currently signed in as ${user.name} (${user.batch} · Student). Ticket status transitions, duplicate merges, official management responses, and campus publishing are restricted exclusively to the 4 elected SRC representatives.`
            : 'Authenticate with one of the 4 elected NST SRC representative accounts to access ticket triage, duplicate consolidation, and campus publishing controls.'}
        </p>

        <div className="border border-[var(--border)] bg-[var(--surface)] p-4 font-mono text-xs space-y-1.5">
          <div className="text-[10px] uppercase text-[var(--ink-muted)] mb-2">
            Authorized SRC Portfolios (2026–2027)
          </div>
          <div>• Aarav Mehta — SRC President (Ramanujan)</div>
          <div>• Diya Kulkarni — VP Student Experience &amp; Welfare (Turing)</div>
          <div>• Kabir Sharma — General Secretary Hostel Life (Hopper)</div>
          <div>• Meera Nair — Clubs &amp; Culture Coordinator (Ramanujan)</div>
        </div>

        <button
          type="button"
          onClick={openAuthModal}
          className="inline-flex items-center gap-2 bg-[var(--ink)] text-[var(--bg)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] px-5 py-3 font-mono text-xs uppercase tracking-wider font-semibold transition-colors cursor-pointer"
        >
          <Shield className="h-4 w-4" />
          Sign In / Switch to SRC Admin Account
        </button>
      </div>
    );
  }

  const handleSaveTriage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeIssue) return;
    setSavingTriage(true);
    try {
      const res = await fetch(`/api/issues/${activeIssue.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: editStatus,
          adminResponse: editResponse,
        }),
      });
      if (res.ok) {
        await reloadAll();
        pushToast(
          activeIssue.ticketCode,
          `Status set to "${editStatus}" with official SRC response.`,
          'accent'
        );
      }
    } finally {
      setSavingTriage(false);
    }
  };

  const handleMerge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (duplicateIds.length === 0) return;
    setMerging(true);
    try {
      const res = await fetch('/api/admin/issues/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          canonicalId,
          duplicateIds,
          mergeNote,
        }),
      });
      const data = (await res.json()) as { issue?: IssueDTO; error?: string };
      if (!res.ok || !data.issue) {
        pushToast('ERROR', data.error ?? 'Merge failed.');
        return;
      }
      setDuplicateIds([]);
      setMergeNote('');
      await reloadAll();
      pushToast(
        data.issue.ticketCode,
        `Consolidated duplicates into ${data.issue.ticketCode} (${data.issue.upvotes} upvotes).`,
        'accent'
      );
    } finally {
      setMerging(false);
    }
  };

  const handlePublishEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: eventTitle,
        category: eventCategory,
        organizer: eventOrganizer,
        batchScope: eventBatch,
        startAt: `${eventDate}:00+05:30`,
        endAt: `${eventDate}:00+05:30`,
        venue: eventVenue,
        description: eventDesc,
        registrationRequired: false,
      }),
    });
    if (res.ok) {
      setEventTitle('');
      setEventVenue('');
      setEventDesc('');
      pushToast('CALENDAR', 'New campus event published live.', 'accent');
    }
  };

  const handlePublishOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/opportunities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: oppTitle,
        organization: oppOrg,
        domain: oppDomain,
        deadline: oppDeadline,
        isRolling: false,
        stipendOrPrize: oppReward,
        eligibility: oppEligibility,
        applyUrl: oppUrl,
        summary: oppSummary,
        tags: [oppDomain, 'NST Curated'],
      }),
    });
    if (res.ok) {
      setOppTitle('');
      setOppOrg('');
      setOppReward('');
      setOppSummary('');
      pushToast('OPPORTUNITY', 'Opportunity posted to student board.', 'accent');
    }
  };

  const handlePublishChangelog = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/changelog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        youSaid: chgYouSaid,
        weDid: chgWeDid,
        domain: chgDomain,
        impactMetric: chgMetric,
        linkedTicketsCount: chgCount,
      }),
    });
    if (res.ok) {
      setChgYouSaid('');
      setChgWeDid('');
      setChgMetric('');
      pushToast('CHANGELOG', '"You Said, We Did" record published.', 'accent');
    }
  };

  const handleProposalDecision = async (
    id: string,
    status: ClubProposalDTO['status']
  ) => {
    const res = await fetch('/api/clubs/proposals', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      await reloadAll();
      pushToast('PROPOSAL', `Proposal marked ${status}.`, 'accent');
    }
  };

  const handleQuestionDecision = async (
    questionId: string,
    status: 'Queued' | 'Addressed'
  ) => {
    const res = await fetch(`/api/town-halls/questions/${questionId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await reloadAll();
      pushToast('TOWN HALL', `Question marked ${status}.`);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)]">
            <Shield className="h-3.5 w-3.5" />
            06 / SRC COUNCIL GOVERNANCE CONSOLE
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight mt-2">
            Welcome, {user.name}
          </h1>
          <p className="font-mono text-xs text-[var(--ink-muted)] mt-1">
            {user.portfolioTitle} · {user.batch} Batch · Authenticated Session
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['triage', 'Ticket Triage & Replies'],
              ['merge', 'Merge Duplicates'],
              ['publish', 'Publish Events / Opps / Changelog'],
              ['reviews', 'Proposals & Town Hall Qs'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 border font-mono text-[11px] uppercase tracking-wider cursor-pointer ${
                tab === id
                  ? 'border-[var(--border-strong)] bg-[var(--ink)] text-[var(--bg)]'
                  : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* TAB 1: Triage & Official Responses */}
      {tab === 'triage' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 border border-[var(--border-strong)] bg-[var(--surface-elevated)]">
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[var(--border-strong)] max-h-[600px] overflow-y-auto divide-y divide-[var(--border)]">
            {issues.map((iss) => {
              const selected = iss.id === activeIssue?.id;
              return (
                <button
                  key={iss.id}
                  type="button"
                  onClick={() => handleSelectIssue(iss)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--surface)] border-l-4 border-l-[var(--accent)]'
                      : 'hover:bg-[var(--surface)]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="font-bold">{iss.ticketCode}</span>
                    <span>
                      {iss.upvotes} ▲ · {iss.batch}
                    </span>
                  </div>
                  <div className="font-display font-bold text-sm mt-1">
                    {iss.title}
                  </div>
                  <div className="font-mono text-[10px] text-[var(--ink-muted)] mt-1">
                    {iss.status} · Audit {iss.authorAuditHash}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8">
            {activeIssue ? (
              <form onSubmit={handleSaveTriage} className="space-y-5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono text-xs px-2 py-0.5 bg-[var(--ink)] text-[var(--bg)]">
                    {activeIssue.ticketCode}
                  </span>
                  <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                    VERIFIED AUTHOR HASH: {activeIssue.authorAuditHash} (
                    {activeIssue.authorDisplay})
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-2xl font-bold">
                    {activeIssue.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--ink-muted)] mt-2 leading-relaxed">
                    {activeIssue.description}
                  </p>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                    Update Resolution Pipeline Stage
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ISSUE_STATUSES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setEditStatus(st)}
                        className={`text-left px-3 py-2.5 border font-mono text-[11px] uppercase cursor-pointer ${
                          editStatus === st
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                            : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                    Official SRC / NST Management Response
                  </label>
                  <textarea
                    rows={5}
                    value={editResponse}
                    onChange={(e) => setEditResponse(e.target.value)}
                    placeholder="Post verified actions taken, campus operations ETA, SLA ticket numbers, or resolution proof..."
                    className="w-full border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingTriage}
                  className="inline-flex items-center gap-2 bg-[var(--ink)] text-[var(--bg)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] px-5 py-3 font-mono text-xs uppercase tracking-wider font-semibold transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {savingTriage
                    ? 'Broadcasting Update...'
                    : 'Save Status & Official Response'}
                </button>
              </form>
            ) : null}
          </div>
        </section>
      )}

      {/* TAB 2: Duplicate Merger */}
      {tab === 'merge' && (
        <section className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3">
            <GitMerge className="h-5 w-5 text-[var(--accent)] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-2xl font-bold">
                Consolidate Recurring / Duplicate Issues
              </h2>
              <p className="text-xs sm:text-sm text-[var(--ink-muted)] mt-1">
                Select one canonical master ticket and check one or more duplicate submissions. Unique student upvotes are transferred atomically without double-counting the same voter.
              </p>
            </div>
          </div>

          <form onSubmit={handleMerge} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-3">
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                1. Canonical Master Ticket
              </label>
              <select
                value={canonicalId}
                onChange={(e) => {
                  setCanonicalId(e.target.value);
                  setDuplicateIds((prev) =>
                    prev.filter((id) => id !== e.target.value)
                  );
                }}
                className="w-full border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2.5 text-xs font-mono"
              >
                {issues.map((iss) => (
                  <option key={iss.id} value={iss.id}>
                    {iss.ticketCode} ({iss.upvotes} ▲) — {iss.title.slice(0, 56)}
                  </option>
                ))}
              </select>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-1.5 mt-4">
                  Merge Audit Note (Optional)
                </label>
                <input
                  type="text"
                  value={mergeNote}
                  onChange={(e) => setMergeNote(e.target.value)}
                  placeholder="e.g., Consolidated Hopper evening shuttle complaints"
                  className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={merging || duplicateIds.length === 0}
                className="w-full mt-4 inline-flex items-center justify-center gap-2 bg-[var(--accent)] text-[var(--accent-ink)] px-4 py-3 font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer disabled:opacity-40"
              >
                <GitMerge className="h-4 w-4" />
                {merging
                  ? 'Merging Transactions...'
                  : `Merge ${duplicateIds.length} Duplicate(s)`}
              </button>
            </div>

            <div className="lg:col-span-7 space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                2. Select Duplicate Tickets to Consolidate
              </div>
              <div className="border border-[var(--border)] max-h-[380px] overflow-y-auto divide-y divide-[var(--border)]">
                {issues
                  .filter((iss) => iss.id !== canonicalId)
                  .map((iss) => {
                    const checked = duplicateIds.includes(iss.id);
                    return (
                      <label
                        key={iss.id}
                        className="flex items-start gap-3 p-3.5 cursor-pointer hover:bg-[var(--surface)]/60"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setDuplicateIds((prev) => [...prev, iss.id]);
                            } else {
                              setDuplicateIds((prev) =>
                                prev.filter((id) => id !== iss.id)
                              );
                            }
                          }}
                          className="mt-1 accent-[var(--accent)]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between font-mono text-[10px]">
                            <span className="font-bold">{iss.ticketCode}</span>
                            <span>
                              {iss.upvotes} ▲ · {iss.batch}
                            </span>
                          </div>
                          <div className="text-xs font-semibold mt-0.5">
                            {iss.title}
                          </div>
                        </div>
                      </label>
                    );
                  })}
              </div>
            </div>
          </form>
        </section>
      )}

      {/* TAB 3: Publish Events / Opportunities / Changelog */}
      {tab === 'publish' && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Publish Campus Event */}
          <form
            onSubmit={handlePublishEvent}
            className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-5 space-y-3"
          >
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase text-[var(--accent)]">
              <PlusCircle className="h-3.5 w-3.5" />
              Publish Campus Event
            </div>
            <input
              required
              type="text"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              placeholder="Event Title"
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={eventCategory}
                onChange={(e) =>
                  setEventCategory(e.target.value as EventCategory)
                }
                className="border border-[var(--border)] bg-[var(--bg)] px-2 py-2 text-xs"
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={eventBatch}
                onChange={(e) =>
                  setEventBatch(e.target.value as Batch | 'All Cohorts')
                }
                className="border border-[var(--border)] bg-[var(--bg)] px-2 py-2 text-xs"
              >
                <option value="All Cohorts">All Cohorts</option>
                {BATCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <input
              required
              type="datetime-local"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-mono"
            />
            <input
              required
              type="text"
              value={eventVenue}
              onChange={(e) => setEventVenue(e.target.value)}
              placeholder="Venue (e.g., NST Amphitheatre)"
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <input
              required
              type="text"
              value={eventOrganizer}
              onChange={(e) => setEventOrganizer(e.target.value)}
              placeholder="Organizer Club / Council"
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={3}
              value={eventDesc}
              onChange={(e) => setEventDesc(e.target.value)}
              placeholder="Event details..."
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full bg-[var(--ink)] text-[var(--bg)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] py-2.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer"
            >
              Publish Event to Calendar
            </button>
          </form>

          {/* Publish Opportunity */}
          <form
            onSubmit={handlePublishOpportunity}
            className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-5 space-y-3"
          >
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase text-[var(--accent)]">
              <Sparkles className="h-3.5 w-3.5" />
              Publish Opportunity
            </div>
            <input
              required
              type="text"
              value={oppTitle}
              onChange={(e) => setOppTitle(e.target.value)}
              placeholder="Opportunity Title"
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <input
              required
              type="text"
              value={oppOrg}
              onChange={(e) => setOppOrg(e.target.value)}
              placeholder="Organization / Host"
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={oppDomain}
                onChange={(e) =>
                  setOppDomain(e.target.value as OpportunityDomain)
                }
                className="border border-[var(--border)] bg-[var(--bg)] px-2 py-2 text-xs"
              >
                {OPPORTUNITY_DOMAINS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                required
                type="date"
                value={oppDeadline}
                onChange={(e) => setOppDeadline(e.target.value)}
                className="border border-[var(--border)] bg-[var(--bg)] px-2 py-2 text-xs font-mono"
              />
            </div>
            <input
              required
              type="text"
              value={oppReward}
              onChange={(e) => setOppReward(e.target.value)}
              placeholder="Stipend / Prize (e.g., ₹50,000/mo)"
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <input
              required
              type="text"
              value={oppEligibility}
              onChange={(e) => setOppEligibility(e.target.value)}
              placeholder="Eligibility (e.g., Turing & Hopper)"
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <input
              required
              type="text"
              value={oppUrl}
              onChange={(e) => setOppUrl(e.target.value)}
              placeholder="Application URL"
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={2}
              value={oppSummary}
              onChange={(e) => setOppSummary(e.target.value)}
              placeholder="Summary & how SRC supports..."
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full bg-[var(--ink)] text-[var(--bg)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] py-2.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer"
            >
              Publish to Opportunities Board
            </button>
          </form>

          {/* Publish "You Said, We Did" Changelog */}
          <form
            onSubmit={handlePublishChangelog}
            className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-5 space-y-3"
          >
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase text-[var(--accent)]">
              <Megaphone className="h-3.5 w-3.5" />
              Publish &ldquo;You Said, We Did&rdquo;
            </div>
            <select
              value={chgDomain}
              onChange={(e) => setChgDomain(e.target.value as IssueDomain)}
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            >
              {ISSUE_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <textarea
              required
              rows={3}
              value={chgYouSaid}
              onChange={(e) => setChgYouSaid(e.target.value)}
              placeholder="You Said (consolidated student feedback)..."
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={3}
              value={chgWeDid}
              onChange={(e) => setChgWeDid(e.target.value)}
              placeholder="We Did (concrete action implemented by NST Management)..."
              className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                type="text"
                value={chgMetric}
                onChange={(e) => setChgMetric(e.target.value)}
                placeholder="Outcome metric"
                className="border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs"
              />
              <input
                required
                type="number"
                min={1}
                value={chgCount}
                onChange={(e) => setChgCount(Number(e.target.value))}
                placeholder="Linked tickets"
                className="border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-[var(--ink)] text-[var(--bg)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] py-2.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer"
            >
              Log Official Outcome
            </button>
          </form>
        </section>
      )}

      {/* TAB 4: Review Club Proposals & Town Hall Questions */}
      {tab === 'reviews' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">
              Club &amp; Initiative Proposals ({proposals.length})
            </h2>
            <div className="space-y-3">
              {proposals.map((p) => (
                <div
                  key={p.id}
                  className="border border-[var(--border)] bg-[var(--bg)] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span>
                      {p.proposalCode} · {p.proposerName} ({p.proposerBatch})
                    </span>
                    <span className="text-[var(--accent)]">{p.status}</span>
                  </div>
                  <div className="font-display font-bold text-sm">
                    {p.title}
                  </div>
                  <p className="text-xs text-[var(--ink-muted)]">{p.summary}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(['Approved', 'In Discussion', 'Archived'] as const).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => void handleProposalDecision(p.id, st)}
                          className="px-2.5 py-1 border border-[var(--border-strong)] font-mono text-[10px] uppercase hover:bg-[var(--ink)] hover:text-[var(--bg)] cursor-pointer"
                        >
                          {st}
                        </button>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">
              Town Hall Floor Questions
            </h2>
            <div className="space-y-3">
              {townHalls.flatMap((th) =>
                th.questions.map((q) => (
                  <div
                    key={q.id}
                    className="border border-[var(--border)] bg-[var(--bg)] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span>
                        {th.sessionCode} · {q.authorDisplay}
                      </span>
                      <span>{q.status}</span>
                    </div>
                    <p className="text-xs leading-relaxed">{q.question}</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void handleQuestionDecision(q.id, 'Addressed')
                        }
                        className="px-2.5 py-1 border border-[var(--resolved)] text-[var(--resolved)] font-mono text-[10px] uppercase cursor-pointer"
                      >
                        Mark Addressed
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleQuestionDecision(q.id, 'Queued')
                        }
                        className="px-2.5 py-1 border border-[var(--border)] font-mono text-[10px] uppercase cursor-pointer"
                      >
                        Re-Queue
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
