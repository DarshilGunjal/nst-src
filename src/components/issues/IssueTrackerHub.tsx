'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUp,
  EyeOff,
  GitMerge,
  LayoutGrid,
  List,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { usePortal } from '@/components/shell/PortalContext';
import { IssueDossierDrawer } from '@/components/issues/IssueDossierDrawer';
import type { PortalStats } from '@/lib/server/queries';
import {
  BATCHES,
  ISSUE_DOMAINS,
  ISSUE_STATUSES,
  type IssueDTO,
} from '@/lib/types';

export function IssueTrackerHub({
  initialIssues,
  initialStats,
}: {
  initialIssues: IssueDTO[];
  initialStats: PortalStats;
}) {
  const { user, openAuthModal, openRaiseModal, subscribeRealtime, pushToast } =
    usePortal();

  const [issues, setIssues] = useState<IssueDTO[]>(initialIssues);
  const [stats, setStats] = useState<PortalStats>(initialStats);
  const [viewMode, setViewMode] = useState<'kanban' | 'index'>('kanban');
  const [selectedDomain, setSelectedDomain] = useState<string>('All');
  const [selectedBatch, setSelectedBatch] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'upvotes' | 'newest'>('upvotes');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeIssueId, setActiveIssueId] = useState<string | null>(null);

  const reloadIssues = useCallback(async () => {
    const res = await fetch('/api/issues?sort=' + sortBy, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as {
        issues: IssueDTO[];
        stats: PortalStats;
      };
      setIssues(data.issues);
      setStats(data.stats);
    }
  }, [sortBy]);

  useEffect(() => {
    let active = true;
    fetch('/api/issues?sort=' + sortBy, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { issues: IssueDTO[]; stats: PortalStats } | null) => {
        if (active && data) {
          setIssues(data.issues);
          setStats(data.stats);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id, sortBy]);

  useEffect(() => {
    return subscribeRealtime((msg) => {
      if (msg.type.startsWith('issue:')) {
        void reloadIssues();
      }
    });
  }, [subscribeRealtime, reloadIssues]);

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return issues
      .filter((item) => {
        if (selectedDomain !== 'All' && item.domain !== selectedDomain)
          return false;
        if (selectedBatch !== 'All' && item.batch !== selectedBatch)
          return false;
        if (selectedStatus !== 'All' && item.status !== selectedStatus)
          return false;
        if (q) {
          const hay =
            `${item.ticketCode} ${item.title} ${item.description} ${item.subCategory} ${item.locationTag ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') {
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        }
        return b.upvotes - a.upvotes;
      });
  }, [
    issues,
    searchQuery,
    selectedBatch,
    selectedDomain,
    selectedStatus,
    sortBy,
  ]);

  const activeIssue = useMemo(
    () => issues.find((i) => i.id === activeIssueId) ?? null,
    [issues, activeIssueId]
  );

  const handleUpvote = async (issueId: string) => {
    if (!user) {
      openAuthModal();
      pushToast(
        'NST AUTH',
        'Verify your NST student email to upvote issues.',
        'accent'
      );
      return;
    }

    const res = await fetch(`/api/issues/${issueId}/upvote`, {
      method: 'POST',
    });
    if (res.ok) {
      const result = (await res.json()) as {
        issueId: string;
        upvotes: number;
        hasUpvoted: boolean;
      };
      setIssues((prev) =>
        prev.map((item) =>
          item.id === result.issueId
            ? {
                ...item,
                upvotes: result.upvotes,
                hasUpvoted: result.hasUpvoted,
              }
            : item
        )
      );
    }
  };

  return (
    <div className="space-y-8">
      {/* Asymmetric Swiss Editorial Bento Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 border border-[var(--border-strong)] bg-[var(--surface-elevated)]">
        {/* Main Editorial Headline Cell */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-8 p-6 sm:p-8 lg:p-10 border-b lg:border-b-0 lg:border-r border-[var(--border-strong)] flex flex-col justify-between gap-8"
        >
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em]">
              <span className="px-2 py-0.5 bg-[var(--accent)] text-[var(--accent-ink)] font-semibold">
                01 / STUDENT VOICE & ISSUE TRACKER
              </span>
              <span className="px-2 py-0.5 border border-[var(--border)] text-[var(--ink-muted)]">
                NST ADYPU · 2026–2030 GOVERNANCE
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl lg:text-[54px] font-extrabold tracking-[-0.03em] leading-[1.02] mt-5">
              Accountable Campus Governance Across Every Cohort.
            </h1>

            <p className="mt-4 text-sm sm:text-base text-[var(--ink-muted)] max-w-2xl leading-relaxed">
              Raise campus welfare, hostel maintenance, club, or event concerns anonymously or publicly. Upvote recurring issues so the 4 elected SRC representatives escalate high-signal priorities directly to NST Management.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={openRaiseModal}
              className="inline-flex items-center gap-2 bg-[var(--accent)] text-[var(--accent-ink)] px-5 py-3 font-mono text-xs uppercase tracking-wider font-semibold active:scale-[0.985] transition-transform cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              Raise a Concern
            </button>
            <Link
              href="/town-hall"
              className="inline-flex items-center gap-2 border border-[var(--border-strong)] bg-[var(--bg)] hover:bg-[var(--ink)] hover:text-[var(--bg)] px-4 py-3 font-mono text-xs uppercase tracking-wider transition-colors"
            >
              Town Hall & Minutes
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            {!user && (
              <button
                type="button"
                onClick={openAuthModal}
                className="inline-flex items-center gap-1.5 px-3 py-3 font-mono text-xs uppercase tracking-wider text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
              >
                Verify NST Email →
              </button>
            )}
          </div>
        </motion.div>

        {/* Right Bento Metrics Stack */}
        <div className="lg:col-span-4 grid grid-cols-2 bg-[var(--surface)]">
          <div className="p-5 border-b border-r border-[var(--border)] flex flex-col justify-between">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
              Active Pipeline
            </div>
            <div className="font-display text-4xl font-extrabold mt-4">
              {String(stats.totalIssues).padStart(2, '0')}
            </div>
            <div className="font-mono text-[10px] text-[var(--ink-muted)] mt-1">
              VERIFIED TICKETS
            </div>
          </div>

          <div className="p-5 border-b border-[var(--border)] flex flex-col justify-between">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent)]">
              Escalated
            </div>
            <div className="font-display text-4xl font-extrabold mt-4 text-[var(--accent)]">
              {String(stats.escalatedIssues).padStart(2, '0')}
            </div>
            <div className="font-mono text-[10px] text-[var(--ink-muted)] mt-1">
              AT NST MANAGEMENT
            </div>
          </div>

          <div className="p-5 border-r border-[var(--border)] flex flex-col justify-between">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
              Resolved
            </div>
            <div className="font-display text-4xl font-extrabold mt-4">
              {String(stats.resolvedIssues).padStart(2, '0')}
            </div>
            <div className="font-mono text-[10px] text-[var(--resolved)] mt-1">
              CLOSED WITH PROOF
            </div>
          </div>

          <div className="p-5 flex flex-col justify-between">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
              Batch Signal
            </div>
            <div className="mt-3 space-y-1 font-mono text-[11px]">
              {BATCHES.map((b) => (
                <div key={b} className="flex items-center justify-between">
                  <span className="text-[var(--ink-muted)]">{b.toUpperCase()}</span>
                  <span className="font-bold">{stats.batchCounts[b]}</span>
                </div>
              ))}
            </div>
            <div className="font-mono text-[10px] text-[var(--ink-muted)] mt-2">
              {stats.totalUpvotes} TOTAL UPVOTES
            </div>
          </div>
        </div>
      </section>

      {/* Filter & Controls Toolbar */}
      <section className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search + View Toggle */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ticket ID (SRC-26-041), hostel block, or keyword..."
                className="w-full border border-[var(--border)] bg-[var(--bg)] pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Filter by Batch"
                value={selectedBatch}
                onChange={(e) => setSelectedBatch(e.target.value)}
                className="border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 font-mono text-[11px] uppercase focus:outline-none focus:border-[var(--accent)]"
              >
                <option value="All">All Batches</option>
                {BATCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort tickets"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value === 'newest' ? 'newest' : 'upvotes')
                }
                className="border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 font-mono text-[11px] uppercase focus:outline-none focus:border-[var(--accent)]"
              >
                <option value="upvotes">Top Upvoted</option>
                <option value="newest">Most Recent</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3">
            <span className="font-mono text-[11px] text-[var(--ink-muted)]">
              SHOWING <strong className="text-[var(--ink)]">{filteredIssues.length}</strong> TICKETS
            </span>

            <div className="flex border border-[var(--border-strong)]">
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                  viewMode === 'kanban'
                    ? 'bg-[var(--ink)] text-[var(--bg)]'
                    : 'bg-[var(--bg)] text-[var(--ink)]'
                }`}
              >
                <LayoutGrid className="h-3 w-3" />
                Pipeline
              </button>
              <button
                type="button"
                onClick={() => setViewMode('index')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                  viewMode === 'index'
                    ? 'bg-[var(--ink)] text-[var(--bg)]'
                    : 'bg-[var(--bg)] text-[var(--ink)]'
                }`}
              >
                <List className="h-3 w-3" />
                Index
              </button>
            </div>
          </div>
        </div>

        {/* Domain Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {['All', ...ISSUE_DOMAINS].map((domain) => {
            const active = selectedDomain === domain;
            return (
              <button
                key={domain}
                type="button"
                onClick={() => setSelectedDomain(domain)}
                className={`shrink-0 px-3 py-1.5 border font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--border-strong)] bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                    : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]'
                }`}
              >
                {domain === 'All' ? 'All SRC Domains' : domain}
              </button>
            );
          })}
        </div>
      </section>

      {/* Live Resolution Pipeline: Kanban vs Index */}
      {viewMode === 'kanban' ? (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 border border-[var(--border-strong)] bg-[var(--surface-elevated)]">
          {ISSUE_STATUSES.map((status, colIdx) => {
            const colIssues = filteredIssues.filter((i) => i.status === status);
            const isEscalated = status === 'Escalated to NST Management';
            const isResolved = status === 'Resolved';
            return (
              <div
                key={status}
                className={`flex flex-col min-h-[360px] ${
                  colIdx < ISSUE_STATUSES.length - 1
                    ? 'border-b md:border-b-0 md:border-r border-[var(--border-strong)]'
                    : ''
                }`}
              >
                {/* Column Header */}
                <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--surface)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`h-2 w-2 shrink-0 ${
                        isEscalated
                          ? 'bg-[var(--accent)]'
                          : isResolved
                            ? 'bg-[var(--resolved)]'
                            : 'bg-[var(--ink)]'
                      }`}
                    />
                    <span className="font-mono text-[10px] uppercase tracking-wider font-semibold truncate">
                      {status}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 border border-[var(--border)] bg-[var(--surface-elevated)]">
                    {colIssues.length}
                  </span>
                </div>

                {/* Column Tickets */}
                <div className="p-3 space-y-3 flex-1 bg-[var(--bg)]/50">
                  {colIssues.length === 0 ? (
                    <div className="border border-dashed border-[var(--border)] p-4 text-center font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                      No tickets in {status}
                    </div>
                  ) : (
                    colIssues.map((issue) => (
                      <motion.article
                        key={issue.id}
                        layout
                        transition={{ duration: 0.2 }}
                        className="border border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)] transition-colors p-3.5 flex flex-col gap-2.5 group"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 bg-[var(--surface)] border border-[var(--border)]">
                              {issue.ticketCode}
                            </span>
                            <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                              {issue.batch}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => void handleUpvote(issue.id)}
                            aria-label={`Upvote ${issue.ticketCode}`}
                            className={`inline-flex items-center gap-1 px-2 py-1 border font-mono text-[11px] font-semibold active:scale-[0.96] transition-colors cursor-pointer ${
                              issue.hasUpvoted
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                                : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <ArrowUp className="h-3 w-3" />
                            {issue.upvotes}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveIssueId(issue.id)}
                          className="text-left cursor-pointer"
                        >
                          <h3 className="font-display text-sm font-bold leading-snug group-hover:text-[var(--accent)] transition-colors">
                            {issue.title}
                          </h3>
                          <p className="text-xs text-[var(--ink-muted)] line-clamp-2 mt-1 leading-relaxed">
                            {issue.description}
                          </p>
                        </button>

                        <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between gap-2 text-[10px] font-mono text-[var(--ink-muted)]">
                          <span className="truncate">{issue.subCategory}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            {issue.mergedCount > 0 && (
                              <span
                                className="inline-flex items-center gap-0.5 text-[var(--accent)]"
                                title="Merged duplicate reports"
                              >
                                <GitMerge className="h-3 w-3" />+
                                {issue.mergedCount}
                              </span>
                            )}
                            {issue.isAnonymous && (
                              <span title="Anonymous Verified Submission">
                                <EyeOff className="h-3 w-3" />
                              </span>
                            )}
                          </div>
                        </div>
                      </motion.article>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </section>
      ) : (
        <section className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] overflow-x-auto">
          <div className="p-3 border-b border-[var(--border)] bg-[var(--surface)] flex items-center gap-2 flex-wrap">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mr-1">
              Status Filter:
            </span>
            {['All', ...ISSUE_STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setSelectedStatus(st)}
                className={`px-2.5 py-1 border font-mono text-[10px] uppercase cursor-pointer ${
                  selectedStatus === st
                    ? 'border-[var(--border-strong)] bg-[var(--ink)] text-[var(--bg)]'
                    : 'border-[var(--border)] bg-[var(--bg)]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-[var(--border-strong)] font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Issue & Domain</th>
                <th className="py-3 px-4">Batch</th>
                <th className="py-3 px-4">Author</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4 text-right">Upvotes</th>
              </tr>
            </thead>
            <tbody>
              {filteredIssues.map((issue) => (
                <tr
                  key={issue.id}
                  className="border-b border-[var(--border)] hover:bg-[var(--surface)]/60 transition-colors"
                >
                  <td className="py-3.5 px-4 font-mono text-xs font-semibold whitespace-nowrap">
                    {issue.ticketCode}
                  </td>
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => setActiveIssueId(issue.id)}
                      className="text-left hover:text-[var(--accent)] transition-colors cursor-pointer"
                    >
                      <div className="font-display font-bold text-sm">
                        {issue.title}
                      </div>
                      <div className="font-mono text-[10px] text-[var(--ink-muted)] mt-0.5">
                        {issue.domain} · {issue.subCategory}
                      </div>
                    </button>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs">
                    {issue.batch}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[var(--ink-muted)]">
                    {issue.authorDisplay}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-block font-mono text-[10px] uppercase px-2 py-0.5 border ${
                        issue.status === 'Escalated to NST Management'
                          ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-soft)]'
                          : issue.status === 'Resolved'
                            ? 'border-[var(--resolved)] text-[var(--resolved)] bg-[var(--resolved-soft)]'
                            : 'border-[var(--border-strong)]'
                      }`}
                    >
                      {issue.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => void handleUpvote(issue.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 border font-mono text-xs font-semibold cursor-pointer ${
                        issue.hasUpvoted
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg)]'
                      }`}
                    >
                      <ArrowUp className="h-3 w-3" />
                      {issue.upvotes}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Cross-Module Quick Bento Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[var(--border-strong)] bg-[var(--surface-elevated)]">
        {[
          {
            code: '02',
            title: 'Town Hall & "You Said, We Did"',
            desc: 'Upcoming consultation agenda, downloadable PDF/MD minutes, and executed management actions.',
            href: '/town-hall',
          },
          {
            code: '03',
            title: 'Campus Events & Shared Calendar',
            desc: 'Fests, inter-collegiate ICPC sprints, design critiques, and acoustic courtyard schedules.',
            href: '/calendar',
          },
          {
            code: '04',
            title: 'Clubs & Initiative Proposals',
            desc: 'Browse NST club annual goals, leads, resource needs, or pitch a new cross-batch initiative.',
            href: '/clubs',
          },
          {
            code: '05',
            title: 'Opportunities & Fellowships',
            desc: 'Curated competitions, summer internships, seed micro-grants, and leadership intakes.',
            href: '/opportunities',
          },
        ].map((card, i) => (
          <Link
            key={card.href}
            href={card.href}
            className={`p-5 flex flex-col justify-between gap-4 hover:bg-[var(--surface)] transition-colors group ${
              i < 3
                ? 'border-b lg:border-b-0 lg:border-r border-[var(--border-strong)]'
                : ''
            }`}
          >
            <div>
              <div className="flex items-center justify-between font-mono text-[10px] text-[var(--ink-muted)]">
                <span>MODULE {card.code}</span>
                <Sparkles className="h-3 w-3 text-[var(--accent)] opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <h3 className="font-display font-bold text-base mt-2 group-hover:text-[var(--accent)] transition-colors">
                {card.title}
              </h3>
              <p className="text-xs text-[var(--ink-muted)] mt-1.5 leading-relaxed">
                {card.desc}
              </p>
            </div>
            <div className="font-mono text-[10px] uppercase tracking-wider inline-flex items-center gap-1.5">
              Open Module <ArrowRight className="h-3 w-3" />
            </div>
          </Link>
        ))}
      </section>

      <IssueDossierDrawer
        issue={activeIssue}
        onClose={() => setActiveIssueId(null)}
        onUpvote={handleUpvote}
        onCommentAdded={async () => {
          await reloadIssues();
        }}
      />
    </div>
  );
}
