'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUp,
  CheckCircle2,
  EyeOff,
  GitMerge,
  MapPin,
  MessageSquare,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { usePortal } from '@/components/shell/PortalContext';
import { ISSUE_STATUSES, type IssueDTO } from '@/lib/types';

export function IssueDossierDrawer({
  issue,
  onClose,
  onUpvote,
  onCommentAdded,
}: {
  issue: IssueDTO | null;
  onClose: () => void;
  onUpvote: (issueId: string) => Promise<void>;
  onCommentAdded: (issueId: string) => Promise<void>;
}) {
  const { user, openAuthModal, pushToast } = usePortal();
  const [commentBody, setCommentBody] = useState('');
  const [commentAnonymous, setCommentAnonymous] = useState(false);
  const [posting, setPosting] = useState(false);

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issue) return;
    if (!user) {
      openAuthModal();
      return;
    }
    setPosting(true);
    try {
      const res = await fetch(`/api/issues/${issue.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: commentBody,
          isAnonymous: commentAnonymous,
        }),
      });
      if (res.ok) {
        setCommentBody('');
        await onCommentAdded(issue.id);
        pushToast(issue.ticketCode, 'Reply added to ticket thread.');
      }
    } finally {
      setPosting(false);
    }
  };

  return (
    <AnimatePresence>
      {issue && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[80] flex justify-end bg-black/50"
          onClick={onClose}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl h-full border-l border-[var(--border-strong)] bg-[var(--surface-elevated)] text-[var(--ink)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="border-b border-[var(--border)] px-6 py-4 flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-mono text-xs font-semibold px-2 py-0.5 bg-[var(--ink)] text-[var(--bg)]">
                  {issue.ticketCode}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 border border-[var(--border-strong)]">
                  {issue.batch}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  {issue.urgency}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close ticket dossier"
                className="p-1.5 border border-[var(--border)] hover:border-[var(--border-strong)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Title + Upvote */}
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--accent)]">
                    {issue.domain} / {issue.subCategory}
                  </div>
                  <h2 className="font-display text-2xl font-bold tracking-tight leading-snug mt-1">
                    {issue.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => void onUpvote(issue.id)}
                  className={`shrink-0 border px-3 py-2 flex flex-col items-center min-w-[60px] transition-colors active:scale-[0.97] cursor-pointer ${
                    issue.hasUpvoted
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg)] hover:border-[var(--accent)]'
                  }`}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                  <span className="font-mono text-sm font-bold mt-0.5">
                    {issue.upvotes}
                  </span>
                </button>
              </div>

              {/* Status Pipeline Stepper */}
              <div className="border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-3">
                  Resolution Pipeline Stage
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ISSUE_STATUSES.map((st, idx) => {
                    const currentIdx = ISSUE_STATUSES.indexOf(issue.status);
                    const reached = idx <= currentIdx;
                    const active = st === issue.status;
                    return (
                      <div
                        key={st}
                        className={`border px-2.5 py-2 text-[10px] leading-tight ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)] font-semibold'
                            : reached
                              ? 'border-[var(--border-strong)] bg-[var(--surface-elevated)] text-[var(--ink)]'
                              : 'border-[var(--border)] text-[var(--ink-muted)] opacity-60'
                        }`}
                      >
                        <div className="font-mono text-[9px] opacity-70 mb-1">
                          0{idx + 1}
                        </div>
                        {st}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-2 gap-3 text-xs border-y border-[var(--border)] py-3.5">
                <div>
                  <div className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                    Submitted By
                  </div>
                  <div className="mt-0.5 font-medium flex items-center gap-1.5">
                    {issue.isAnonymous && (
                      <EyeOff className="h-3.5 w-3.5 text-[var(--accent)]" />
                    )}
                    <span>{issue.authorDisplay}</span>
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                    Location / Timestamp
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                    <span>{issue.locationTag || 'Campus General'}</span>
                  </div>
                </div>
              </div>

              {/* Merged notice */}
              {issue.mergedCount > 0 && (
                <div className="border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 flex items-center gap-3 text-xs">
                  <GitMerge className="h-4 w-4 text-[var(--accent)] shrink-0" />
                  <span>
                    <strong>{issue.mergedCount}</strong> recurring duplicate report
                    {issue.mergedCount > 1 ? 's' : ''} consolidated into this
                    canonical ticket with deduplicated upvotes.
                  </span>
                </div>
              )}

              {/* Description */}
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                  Issue Narrative
                </div>
                <p className="text-sm leading-relaxed whitespace-pre-line">
                  {issue.description}
                </p>
              </div>

              {/* Official SRC / NST Management Response */}
              <div className="border border-[var(--border-strong)] bg-[var(--surface)] p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[var(--accent)] font-semibold">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Official SRC / NST Management Response
                  </div>
                  {issue.status === 'Resolved' && (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--resolved)]">
                      <CheckCircle2 className="h-3 w-3" />
                      CLOSED
                    </span>
                  )}
                </div>
                {issue.adminResponse ? (
                  <>
                    <p className="text-xs leading-relaxed whitespace-pre-line">
                      {issue.adminResponse}
                    </p>
                    {issue.adminResponderName && (
                      <div className="mt-3 pt-2 border-t border-[var(--border)] font-mono text-[10px] text-[var(--ink-muted)]">
                        Signed: {issue.adminResponderName} ·{' '}
                        {issue.adminResponderRole}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-[var(--ink-muted)]">
                    Pending initial review by the portfolio SRC representative. Upvote this ticket if it affects your cohort.
                  </p>
                )}
              </div>

              {/* Discussion Thread */}
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-3">
                  <MessageSquare className="h-3.5 w-3.5" />
                  Cohort Discussion ({issue.comments.length})
                </div>

                <div className="space-y-2.5 mb-4">
                  {issue.comments.length === 0 ? (
                    <div className="text-xs text-[var(--ink-muted)] border border-dashed border-[var(--border)] p-3">
                      No follow-up notes yet. Share corroborating timestamps or hostel blocks below.
                    </div>
                  ) : (
                    issue.comments.map((c) => (
                      <div
                        key={c.id}
                        className={`border p-3 text-xs ${
                          c.authorRole === 'src_admin'
                            ? 'border-[var(--border-strong)] bg-[var(--surface)]'
                            : 'border-[var(--border)] bg-[var(--bg)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-semibold">
                            {c.authorDisplay}
                          </span>
                          <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                            {new Date(c.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                            })}
                          </span>
                        </div>
                        <p className="leading-relaxed">{c.body}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleCommentSubmit} className="space-y-2.5">
                  <textarea
                    rows={2}
                    required
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder={
                      user
                        ? 'Add evidence, room numbers, or follow-up context...'
                        : 'Sign in with your NST email to add context...'
                    }
                    className="w-full border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-xs focus:outline-none focus:border-[var(--accent)]"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-[11px] text-[var(--ink-muted)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={commentAnonymous}
                        onChange={(e) => setCommentAnonymous(e.target.checked)}
                        className="accent-[var(--accent)]"
                      />
                      Post reply anonymously
                    </label>
                    <button
                      type="submit"
                      disabled={posting}
                      className="inline-flex items-center gap-1.5 bg-[var(--ink)] text-[var(--bg)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] px-3.5 py-2 font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Send className="h-3 w-3" />
                      {posting ? 'Posting...' : 'Post Note'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
