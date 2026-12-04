'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Bookmark, Clock, Search } from 'lucide-react';
import { usePortal } from '@/components/shell/PortalContext';
import { OPPORTUNITY_DOMAINS, type OpportunityDTO } from '@/lib/types';

export function OpportunitiesHub({
  initialOpportunities,
}: {
  initialOpportunities: OpportunityDTO[];
}) {
  const { user, openAuthModal, subscribeRealtime, pushToast } = usePortal();
  const [opportunities, setOpportunities] =
    useState<OpportunityDTO[]>(initialOpportunities);
  const [selectedDomain, setSelectedDomain] = useState<string>('All');
  const [deadlineFilter, setDeadlineFilter] = useState<
    'all' | 'closing-soon' | 'rolling'
  >('all');
  const [search, setSearch] = useState('');

  const reload = useCallback(async () => {
    const res = await fetch('/api/opportunities', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { opportunities: OpportunityDTO[] };
      setOpportunities(data.opportunities);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/opportunities', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { opportunities: OpportunityDTO[] } | null) => {
        if (active && data) {
          setOpportunities(data.opportunities);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    return subscribeRealtime((msg) => {
      if (msg.type === 'opportunity:created') {
        void reload();
      }
    });
  }, [subscribeRealtime, reload]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const referenceNow = new Date('2026-12-01T00:00:00Z').getTime();
    return opportunities.filter((op) => {
      if (selectedDomain !== 'All' && op.domain !== selectedDomain)
        return false;
      if (deadlineFilter === 'rolling' && !op.isRolling) return false;
      if (deadlineFilter === 'closing-soon') {
        if (op.isRolling) return false;
        const daysLeft =
          (new Date(op.deadline).getTime() - referenceNow) /
          (1000 * 60 * 60 * 24);
        if (daysLeft > 20) return false;
      }
      if (q) {
        const hay =
          `${op.oppCode} ${op.title} ${op.organization} ${op.summary} ${op.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [deadlineFilter, opportunities, search, selectedDomain]);

  const handleBookmark = async (oppId: string) => {
    if (!user) {
      openAuthModal();
      return;
    }
    const res = await fetch(`/api/opportunities/${oppId}/bookmark`, {
      method: 'POST',
    });
    if (res.ok) {
      const data = (await res.json()) as {
        opportunityId: string;
        bookmarkCount: number;
        hasBookmarked: boolean;
      };
      setOpportunities((prev) =>
        prev.map((o) =>
          o.id === data.opportunityId
            ? {
                ...o,
                bookmarkCount: data.bookmarkCount,
                hasBookmarked: data.hasBookmarked,
              }
            : o
        )
      );
      pushToast(
        'SAVED',
        data.hasBookmarked ? 'Opportunity bookmarked.' : 'Removed bookmark.'
      );
    }
  };

  return (
    <div className="space-y-8">
      <section className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6 sm:p-8">
        <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)]">
          05 / OPPORTUNITIES &amp; HOLISTIC DEVELOPMENT BOARD
        </div>
        <div className="mt-3 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-none">
            Competitions, Internships &amp; Leadership
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ink-muted)] max-w-md leading-relaxed">
            Curated external fellowships, hackathons eligible for SRC Travel Grants, seed grants, and civic volunteering across NST cohorts.
          </p>
        </div>
      </section>

      {/* Filters */}
      <section className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search fellowships, grants, tech stack..."
              className="w-full border border-[var(--border)] bg-[var(--bg)] pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="flex items-center gap-2">
            {(
              [
                ['all', 'All Deadlines'],
                ['closing-soon', 'Closing ≤20 Days'],
                ['rolling', 'Rolling'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setDeadlineFilter(val)}
                className={`px-3 py-1.5 border font-mono text-[10px] uppercase cursor-pointer ${
                  deadlineFilter === val
                    ? 'border-[var(--border-strong)] bg-[var(--ink)] text-[var(--bg)]'
                    : 'border-[var(--border)] bg-[var(--bg)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {['All', ...OPPORTUNITY_DOMAINS].map((dom) => (
            <button
              key={dom}
              type="button"
              onClick={() => setSelectedDomain(dom)}
              className={`shrink-0 px-3 py-1.5 border font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                selectedDomain === dom
                  ? 'border-[var(--border-strong)] bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                  : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]'
              }`}
            >
              {dom}
            </button>
          ))}
        </div>
      </section>

      {/* Opportunities Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border border-[var(--border-strong)] bg-[var(--surface-elevated)]">
        {filtered.map((op) => (
          <article
            key={op.id}
            className="p-6 border-b md:border-r border-[var(--border-strong)] flex flex-col justify-between gap-5 hover:bg-[var(--surface)]/40 transition-colors"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase px-2 py-0.5 bg-[var(--ink)] text-[var(--bg)]">
                  {op.domain}
                </span>
                <span className="font-mono text-[10px] text-[var(--ink-muted)] inline-flex items-center gap-1">
                  <Clock className="h-3 w-3 text-[var(--accent)]" />
                  {op.isRolling ? 'ROLLING' : `DUE ${op.deadline}`}
                </span>
              </div>

              <div>
                <div className="font-mono text-[10px] text-[var(--ink-muted)] uppercase">
                  {op.organization} · {op.oppCode}
                </div>
                <h2 className="font-display text-xl font-bold leading-snug mt-1">
                  {op.title}
                </h2>
              </div>

              <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                {op.summary}
              </p>

              <div className="border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1 text-xs">
                <div>
                  <span className="font-mono text-[10px] text-[var(--ink-muted)] mr-2">
                    AWARD:
                  </span>
                  <span className="font-semibold">{op.stipendOrPrize}</span>
                </div>
                <div>
                  <span className="font-mono text-[10px] text-[var(--ink-muted)] mr-2">
                    ELIGIBLE:
                  </span>
                  <span>{op.eligibility}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {op.tags.map((t) => (
                  <span
                    key={t}
                    className="font-mono text-[10px] px-2 py-0.5 border border-[var(--border)] text-[var(--ink-muted)]"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border)] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void handleBookmark(op.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 border font-mono text-[10px] uppercase cursor-pointer ${
                  op.hasBookmarked
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]'
                }`}
              >
                <Bookmark className="h-3 w-3" />
                {op.bookmarkCount}
              </button>

              <a
                href={op.applyUrl}
                target={op.applyUrl.startsWith('#') ? undefined : '_blank'}
                rel={op.applyUrl.startsWith('#') ? undefined : 'noreferrer'}
                className="inline-flex items-center gap-1.5 bg-[var(--ink)] text-[var(--bg)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] px-3.5 py-2 font-mono text-[10px] uppercase tracking-wider transition-colors"
              >
                Apply / Brief
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
