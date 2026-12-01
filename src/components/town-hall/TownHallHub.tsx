'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  Download,
  FileText,
  MapPin,
  MessageSquarePlus,
  Send,
  Users,
} from 'lucide-react';
import { usePortal } from '@/components/shell/PortalContext';
import type { ChangelogEntryDTO, TownHallDTO } from '@/lib/types';

export function TownHallHub({
  initialTownHalls,
  initialChangelog,
}: {
  initialTownHalls: TownHallDTO[];
  initialChangelog: ChangelogEntryDTO[];
}) {
  const { user, openAuthModal, subscribeRealtime, pushToast } = usePortal();
  const [townHalls, setTownHalls] = useState<TownHallDTO[]>(initialTownHalls);
  const [changelog, setChangelog] =
    useState<ChangelogEntryDTO[]>(initialChangelog);
  const [questionText, setQuestionText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const reload = useCallback(async () => {
    const res = await fetch('/api/town-halls', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as {
        townHalls: TownHallDTO[];
        changelog: ChangelogEntryDTO[];
      };
      setTownHalls(data.townHalls);
      setChangelog(data.changelog);
    }
  }, []);

  useEffect(() => {
    return subscribeRealtime((msg) => {
      if (
        msg.type === 'townhall:question' ||
        msg.type === 'changelog:created'
      ) {
        void reload();
      }
    });
  }, [subscribeRealtime, reload]);

  const upcoming = townHalls.find((t) => t.status === 'Upcoming') ?? townHalls[0];
  const archived = townHalls.filter((t) => t.status === 'Completed');

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upcoming) return;
    if (!user) {
      openAuthModal();
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/town-halls/${upcoming.id}/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: questionText }),
      });
      if (res.ok) {
        setQuestionText('');
        await reload();
        pushToast(upcoming.sessionCode, 'Question added to Town Hall agenda.', 'accent');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Editorial Section Header */}
      <section className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6 sm:p-8">
        <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)]">
          02 / TOWN HALL & INSTITUTIONAL ENGAGEMENT HUB
        </div>
        <div className="mt-3 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-none">
            Open Consultations &amp; Executed Outcomes
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ink-muted)] max-w-md leading-relaxed">
            Direct dialogue between Ramanujan, Turing, and Hopper students, the 4 SRC representatives, and NST Campus Operations.
          </p>
        </div>
      </section>

      {/* Upcoming Consultation + Agenda Q&A */}
      {upcoming && (
        <section className="grid grid-cols-1 lg:grid-cols-12 border border-[var(--border-strong)] bg-[var(--surface-elevated)]">
          <div className="lg:col-span-7 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-[var(--border-strong)] space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase px-2 py-0.5 bg-[var(--accent)] text-[var(--accent-ink)] font-semibold">
                {upcoming.status === 'Upcoming' ? 'NEXT CONSULTATION' : 'LATEST SESSION'}
              </span>
              <span className="font-mono text-[10px] px-2 py-0.5 border border-[var(--border-strong)]">
                {upcoming.sessionCode}
              </span>
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {upcoming.title}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-y border-[var(--border)] py-4 text-xs">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[var(--accent)] shrink-0" />
                <div>
                  <div className="font-mono text-[10px] text-[var(--ink-muted)]">
                    DATE & TIME
                  </div>
                  <div className="font-semibold">
                    {new Date(upcoming.scheduledAt).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[var(--accent)] shrink-0" />
                <div>
                  <div className="font-mono text-[10px] text-[var(--ink-muted)]">
                    LOCATION
                  </div>
                  <div className="font-semibold truncate">{upcoming.venue}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[var(--accent)] shrink-0" />
                <div>
                  <div className="font-mono text-[10px] text-[var(--ink-muted)]">
                    ATTENDING
                  </div>
                  <div className="font-semibold">
                    {upcoming.attendeeCount} Verified Students
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-3">
                Published Consultation Agenda
              </div>
              <ol className="space-y-2">
                {upcoming.agenda.map((item, idx) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-mono text-[10px] font-bold text-[var(--accent)] mt-0.5">
                      0{idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Pre-Submit Questions Queue */}
          <div className="lg:col-span-5 p-6 sm:p-8 bg-[var(--surface)] flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-3">
                <MessageSquarePlus className="h-3.5 w-3.5 text-[var(--accent)]" />
                Queued Floor Questions ({upcoming.questions.length})
              </div>

              <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                {upcoming.questions.map((q) => (
                  <div
                    key={q.id}
                    className="border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-mono text-[10px] font-semibold">
                        {q.authorDisplay}
                      </span>
                      <span
                        className={`font-mono text-[9px] uppercase px-1.5 py-0.5 border ${
                          q.status === 'Addressed'
                            ? 'border-[var(--resolved)] text-[var(--resolved)]'
                            : 'border-[var(--border)]'
                        }`}
                      >
                        {q.status}
                      </span>
                    </div>
                    <p className="leading-relaxed">{q.question}</p>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleAskQuestion} className="space-y-2.5 pt-4 border-t border-[var(--border)]">
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                Submit Agenda Question Ahead of Town Hall
              </label>
              <textarea
                rows={2}
                required
                minLength={8}
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder={
                  user
                    ? 'Ask the SRC & Management team a direct question...'
                    : 'Sign in with your NST email to submit a Town Hall question...'
                }
                className="w-full border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 py-2 text-xs focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 bg-[var(--ink)] text-[var(--bg)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] px-4 py-2.5 font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? 'Submitting...' : user ? 'Queue Question for Town Hall' : 'Sign In to Queue Question'}
              </button>
            </form>
          </div>
        </section>
      )}

      {/* You Said, We Did Changelog */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent)]">
              TRANSPARENCY LEDGER
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
              &ldquo;You Said, We Did&rdquo; Changelog
            </h2>
          </div>
          <span className="font-mono text-[11px] text-[var(--ink-muted)]">
            {changelog.length} DOCUMENTED ACTIONS BY NST MANAGEMENT
          </span>
        </div>

        <div className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] divide-y divide-[var(--border)]">
          {changelog.map((entry, idx) => (
            <motion.div
              key={entry.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: idx * 0.04 }}
              className="grid grid-cols-1 lg:grid-cols-12"
            >
              <div className="lg:col-span-3 p-5 border-b lg:border-b-0 lg:border-r border-[var(--border)] bg-[var(--surface)] flex flex-col justify-between gap-3">
                <div>
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 bg-[var(--ink)] text-[var(--bg)]">
                    {entry.changelogCode}
                  </span>
                  <div className="font-mono text-[10px] uppercase text-[var(--accent)] mt-2.5">
                    {entry.domain}
                  </div>
                </div>
                <div className="space-y-1 font-mono text-[10px] text-[var(--ink-muted)]">
                  <div>EFFECTIVE: {entry.effectiveDate}</div>
                  <div>{entry.linkedTicketsCount} LINKED STUDENT REPORTS</div>
                  <div>{entry.publishedBy}</div>
                </div>
              </div>

              <div className="lg:col-span-4 p-5 border-b lg:border-b-0 lg:border-r border-[var(--border)]">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                  You Said (Consolidated Feedback)
                </div>
                <p className="text-sm leading-relaxed">{entry.youSaid}</p>
              </div>

              <div className="lg:col-span-5 p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--resolved)] font-semibold mb-2">
                    We Did (Concrete Management Action)
                  </div>
                  <p className="text-sm leading-relaxed">{entry.weDid}</p>
                </div>
                <div className="inline-flex self-start font-mono text-[10px] uppercase px-2.5 py-1 border border-[var(--resolved)] text-[var(--resolved)] bg-[var(--resolved-soft)]">
                  Outcome: {entry.impactMetric}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Downloadable Meeting Minutes Archive */}
      <section className="space-y-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            OFFICIAL ARCHIVE
          </div>
          <h2 className="font-display text-2xl font-bold tracking-tight mt-1">
            Downloadable Town Hall Minutes
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {archived.map((session) => (
            <article
              key={session.id}
              className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6 flex flex-col justify-between gap-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] px-2 py-0.5 border border-[var(--border-strong)]">
                    {session.sessionCode}
                  </span>
                  <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                    {session.attendeeCount} ATTENDEES
                  </span>
                </div>
                <h3 className="font-display text-xl font-bold mt-3">
                  {session.minutesTitle ?? session.title}
                </h3>
                <p className="text-xs text-[var(--ink-muted)] mt-2 leading-relaxed">
                  {session.minutesSummary}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 pt-4 border-t border-[var(--border)]">
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--ink-muted)]">
                  <FileText className="h-3.5 w-3.5" />
                  MARKDOWN TRANSCRIPT (.MD)
                </div>
                <a
                  href={`/api/minutes/${session.id}/download`}
                  download
                  className="inline-flex items-center gap-1.5 bg-[var(--ink)] text-[var(--bg)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] px-3.5 py-2 font-mono text-[10px] uppercase tracking-wider transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Minutes
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
