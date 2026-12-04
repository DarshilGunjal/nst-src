'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { EyeOff, Eye, X, Lock, Send } from 'lucide-react';
import { usePortal } from '@/components/shell/PortalContext';
import {
  BATCHES,
  DOMAIN_SUBCATEGORIES,
  ISSUE_DOMAINS,
  ISSUE_URGENCIES,
  type Batch,
  type IssueDTO,
  type IssueDomain,
  type IssueUrgency,
} from '@/lib/types';

export function RaiseConcernModal({
  onCreated,
}: {
  onCreated?: (issue: IssueDTO) => void;
}) {
  const {
    user,
    raiseModalOpen,
    closeRaiseModal,
    openAuthModal,
    pushToast,
  } = usePortal();

  const [domain, setDomain] = useState<IssueDomain>('Student Experience & Welfare');
  const [subCategory, setSubCategory] = useState<string>('Transport');
  const [batchOverride, setBatchOverride] = useState<Batch | null>(null);
  const [urgency, setUrgency] = useState<IssueUrgency>('Priority');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [title, setTitle] = useState('');
  const [locationTag, setLocationTag] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const batch: Batch = batchOverride ?? user?.batch ?? 'Turing';

  const handleDomainSelect = (nextDomain: IssueDomain) => {
    setDomain(nextDomain);
    const subs = DOMAIN_SUBCATEGORIES[nextDomain];
    if (!subs.includes(subCategory)) {
      setSubCategory(subs[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      closeRaiseModal();
      openAuthModal();
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          domain,
          subCategory,
          batch,
          locationTag,
          urgency,
          isAnonymous,
        }),
      });
      const data = (await res.json()) as { issue?: IssueDTO; error?: string };
      if (!res.ok || !data.issue) {
        setError(data.error ?? 'Failed to submit ticket.');
        return;
      }
      pushToast(
        data.issue.ticketCode,
        'Ticket logged into the live SRC resolution pipeline.',
        'accent'
      );
      setTitle('');
      setLocationTag('');
      setDescription('');
      closeRaiseModal();
      onCreated?.(data.issue);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {raiseModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/55 p-4"
          onClick={closeRaiseModal}
        >
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] text-[var(--ink)] max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent)]">
                  01 / STUDENT VOICE DISPATCH
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight mt-0.5">
                  Raise a Campus or Hostel Concern
                </h2>
              </div>
              <button
                type="button"
                onClick={closeRaiseModal}
                aria-label="Close concern modal"
                className="p-1.5 border border-transparent hover:border-[var(--border-strong)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!user ? (
              <div className="p-6 space-y-4">
                <div className="border border-[var(--border-strong)] bg-[var(--surface)] p-4 flex items-start gap-3">
                  <Lock className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold">
                      NST Student Verification Required
                    </div>
                    <p className="text-xs text-[var(--ink-muted)] mt-1 leading-relaxed">
                      Every submission is verified against an active NST student email so external spam cannot flood the council queue—even when you choose Anonymous Submission.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    closeRaiseModal();
                    openAuthModal();
                  }}
                  className="w-full bg-[var(--accent)] text-[var(--accent-ink)] px-4 py-3 font-mono text-xs uppercase tracking-wider font-semibold cursor-pointer"
                >
                  Verify NST Email to Continue
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="p-6 space-y-5">
                {error && (
                  <div className="border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-2 text-xs">
                    {error}
                  </div>
                )}

                {/* Domain Selector */}
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                    Official SRC Domain *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ISSUE_DOMAINS.map((d) => {
                      const active = domain === d;
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => handleDomainSelect(d)}
                          className={`text-left px-3 py-2.5 border text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--border-strong)] bg-[var(--ink)] text-[var(--bg)]'
                              : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Subcategory + Batch + Urgency */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                      Focus Area
                    </label>
                    <select
                      value={subCategory}
                      onChange={(e) => setSubCategory(e.target.value)}
                      className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs focus:outline-none focus:border-[var(--accent)]"
                    >
                      {DOMAIN_SUBCATEGORIES[domain].map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                      Batch Tag
                    </label>
                    <select
                      value={batch}
                      onChange={(e) => setBatchOverride(e.target.value as Batch)}
                      className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs focus:outline-none focus:border-[var(--accent)]"
                    >
                      {BATCHES.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                      Urgency Tier
                    </label>
                    <select
                      value={urgency}
                      onChange={(e) => setUrgency(e.target.value as IssueUrgency)}
                      className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs focus:outline-none focus:border-[var(--accent)]"
                    >
                      {ISSUE_URGENCIES.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Title & Location */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                      Issue Headline *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={6}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Concise, actionable summary of the issue"
                      className="w-full border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                      Location / Block
                    </label>
                    <input
                      type="text"
                      value={locationTag}
                      onChange={(e) => setLocationTag(e.target.value)}
                      placeholder="Hostel C · Floor 4"
                      className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                    Details, Timing & Proposed Resolution *
                  </label>
                  <textarea
                    required
                    minLength={15}
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe what happened, frequency, affected cohorts, and any immediate safety/operational context..."
                    className="w-full border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)] resize-y"
                  />
                </div>

                {/* Privacy Toggle */}
                <div className="border border-[var(--border)] bg-[var(--surface)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    {isAnonymous ? (
                      <EyeOff className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
                    ) : (
                      <Eye className="h-4 w-4 text-[var(--ink)] shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="text-xs font-semibold">
                        {isAnonymous
                          ? 'Anonymous Submission (Identity Hidden Publicly)'
                          : `Public Attribution (${user.name} · ${user.batch})`}
                      </div>
                      <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                        {isAnonymous
                          ? 'Your verified NST email stays encrypted/hashed on the backend; public feed displays only "Anonymous (Verified NST)".'
                          : 'Your name and batch cohort tag will be shown publicly alongside this ticket.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex border border-[var(--border-strong)] shrink-0 self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => setIsAnonymous(true)}
                      className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                        isAnonymous
                          ? 'bg-[var(--ink)] text-[var(--bg)]'
                          : 'bg-[var(--surface-elevated)] text-[var(--ink)]'
                      }`}
                    >
                      Anonymous
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAnonymous(false)}
                      className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                        !isAnonymous
                          ? 'bg-[var(--ink)] text-[var(--bg)]'
                          : 'bg-[var(--surface-elevated)] text-[var(--ink)]'
                      }`}
                    >
                      Public
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={closeRaiseModal}
                    className="px-4 py-2.5 border border-[var(--border)] font-mono text-xs uppercase tracking-wider hover:border-[var(--border-strong)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center gap-2 bg-[var(--accent)] text-[var(--accent-ink)] px-5 py-2.5 font-mono text-xs uppercase tracking-wider font-semibold active:scale-[0.985] cursor-pointer disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {submitting ? 'Dispatching...' : 'Dispatch to SRC Pipeline'}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
