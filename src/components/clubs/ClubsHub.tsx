'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Layers, Plus, Send, Target, Users, Wrench, X } from 'lucide-react';
import { usePortal } from '@/components/shell/PortalContext';
import type { ClubDTO, ClubProposalDTO } from '@/lib/types';

export function ClubsHub({
  initialClubs,
  initialProposals,
}: {
  initialClubs: ClubDTO[];
  initialProposals: ClubProposalDTO[];
}) {
  const { user, openAuthModal, subscribeRealtime, pushToast } = usePortal();
  const [clubs] = useState<ClubDTO[]>(initialClubs);
  const [proposals, setProposals] =
    useState<ClubProposalDTO[]>(initialProposals);
  const [modalOpen, setModalOpen] = useState(false);

  const [proposalType, setProposalType] =
    useState<ClubProposalDTO['proposalType']>('Collaboration');
  const [clubId, setClubId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [requestedResources, setRequestedResources] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const reloadProposals = useCallback(async () => {
    const res = await fetch('/api/clubs/proposals', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { proposals: ClubProposalDTO[] };
      setProposals(data.proposals);
    }
  }, []);

  useEffect(() => {
    return subscribeRealtime((msg) => {
      if (msg.type === 'proposal:updated') {
        void reloadProposals();
      }
    });
  }, [subscribeRealtime, reloadProposals]);

  const openCollabForClub = (id: string) => {
    setClubId(id);
    setProposalType(id ? 'Collaboration' : 'New Initiative');
    setModalOpen(true);
  };

  const handleSubmitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setModalOpen(false);
      openAuthModal();
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/clubs/proposals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clubId: clubId || null,
          proposalType,
          title,
          summary,
          requestedResources,
        }),
      });
      if (res.ok) {
        setTitle('');
        setSummary('');
        setRequestedResources('');
        setModalOpen(false);
        await reloadProposals();
        pushToast('CLUB PROPOSAL', 'Pitch submitted to SRC & club leads.', 'accent');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)]">
            04 / CLUBS & STUDENT ORGANISATIONS DIRECTORY
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-none mt-3">
            Student Collectives &amp; Charters
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ink-muted)] max-w-2xl mt-3 leading-relaxed">
            Transparent annual goals, active cross-batch leads, and declared resource needs for every SRC-chartered organisation—plus a direct pitch pipeline for new student initiatives.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openCollabForClub('')}
          className="shrink-0 inline-flex items-center gap-2 bg-[var(--accent)] text-[var(--accent-ink)] px-5 py-3 font-mono text-xs uppercase tracking-wider font-semibold active:scale-[0.985] cursor-pointer"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          Pitch Collaboration / New Club
        </button>
      </section>

      {/* Clubs Directory Bento Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 border border-[var(--border-strong)] bg-[var(--surface-elevated)]">
        {clubs.map((club, idx) => (
          <article
            key={club.id}
            className={`p-6 flex flex-col justify-between gap-5 border-b border-[var(--border-strong)] ${
              idx % 2 === 0 ? 'md:border-r' : ''
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-[10px] uppercase px-2 py-0.5 bg-[var(--surface)] border border-[var(--border)]">
                    {club.category}
                  </span>
                  <h2 className="font-display text-2xl font-bold tracking-tight mt-2">
                    {club.name}
                  </h2>
                </div>
                <div className="text-right font-mono text-xs shrink-0">
                  <div className="inline-flex items-center gap-1 font-bold">
                    <Users className="h-3.5 w-3.5 text-[var(--accent)]" />
                    {club.memberCount}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">MEMBERS</div>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[var(--ink-muted)] leading-relaxed">
                {club.description}
              </p>

              {/* Annual Goals */}
              <div className="border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                  <Target className="h-3 w-3 text-[var(--accent)]" />
                  2026–2027 Annual Goals
                </div>
                <ul className="space-y-1.5 text-xs">
                  {club.annualGoals.map((g) => (
                    <li key={g} className="flex items-start gap-2">
                      <span className="font-mono text-[var(--accent)]">→</span>
                      <span>{g}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Resource Needs */}
              <div className="border border-[var(--border)] bg-[var(--surface)] p-3.5">
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                  <Wrench className="h-3 w-3" />
                  Declared Resource Needs
                </div>
                <ul className="space-y-1 text-xs text-[var(--ink-muted)]">
                  {club.resourceNeeds.map((n) => (
                    <li key={n}>• {n}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs">
                <div className="font-semibold">
                  Lead: {club.leadName}{' '}
                  <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                    ({club.leadBatch})
                  </span>
                </div>
                <div className="font-mono text-[10px] text-[var(--ink-muted)] mt-0.5">
                  {club.meetingCadence}
                </div>
              </div>

              <button
                type="button"
                onClick={() => openCollabForClub(club.id)}
                className="shrink-0 px-3.5 py-2 border border-[var(--border-strong)] bg-[var(--bg)] hover:bg-[var(--ink)] hover:text-[var(--bg)] font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
              >
                Propose Collab
              </button>
            </div>
          </article>
        ))}
      </section>

      {/* Active Student Proposals Queue */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
              STUDENT INITIATIVE PIPELINE
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight mt-1">
              Recent Collaboration &amp; New Club Proposals
            </h2>
          </div>
          <span className="font-mono text-xs text-[var(--ink-muted)]">
            {proposals.length} PROPOSALS
          </span>
        </div>

        <div className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] divide-y divide-[var(--border)]">
          {proposals.map((p) => (
            <div
              key={p.id}
              className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                  <span className="px-1.5 py-0.5 bg-[var(--ink)] text-[var(--bg)]">
                    {p.proposalCode}
                  </span>
                  <span className="px-1.5 py-0.5 border border-[var(--border)]">
                    {p.proposalType}
                  </span>
                  {p.clubName && (
                    <span className="text-[var(--accent)]">
                      WITH {p.clubName.toUpperCase()}
                    </span>
                  )}
                </div>
                <h3 className="font-display text-lg font-bold">{p.title}</h3>
                <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                  {p.summary}
                </p>
                <div className="font-mono text-[10px] text-[var(--ink-muted)]">
                  BY {p.proposerName.toUpperCase()} ({p.proposerBatch.toUpperCase()}) · REQUESTS: {p.requestedResources}
                </div>
              </div>

              <span
                className={`shrink-0 self-start md:self-center font-mono text-[10px] uppercase px-3 py-1 border ${
                  p.status === 'Approved'
                    ? 'border-[var(--resolved)] text-[var(--resolved)] bg-[var(--resolved-soft)]'
                    : 'border-[var(--border-strong)] bg-[var(--surface)]'
                }`}
              >
                {p.status}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Proposal Submission Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[85] flex items-center justify-center bg-black/55 p-4"
            onClick={() => setModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] text-[var(--ink)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-4">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[var(--accent)]" />
                  <h2 className="font-display font-bold text-lg">
                    Submit Club Collaboration / Initiative Pitch
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1 border border-transparent hover:border-[var(--border-strong)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitProposal} className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-[10px] uppercase text-[var(--ink-muted)] mb-1.5">
                      Proposal Type
                    </label>
                    <select
                      value={proposalType}
                      onChange={(e) =>
                        setProposalType(
                          e.target.value as ClubProposalDTO['proposalType']
                        )
                      }
                      className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                    >
                      <option value="Collaboration">Collaboration</option>
                      <option value="New Initiative">New Initiative / Club</option>
                      <option value="Resource Request">Resource Request</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase text-[var(--ink-muted)] mb-1.5">
                      Partner Club (Optional)
                    </label>
                    <select
                      value={clubId}
                      onChange={(e) => setClubId(e.target.value)}
                      className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                    >
                      <option value="">Independent / Cross-Cohort</option>
                      {clubs.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase text-[var(--ink-muted)] mb-1.5">
                    Proposal Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Campus Hardware Swap & Open Hardware Clinic"
                    className="w-full border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase text-[var(--ink-muted)] mb-1.5">
                    Scope & Student Impact *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="Describe objectives, participating batches, and planned deliverables..."
                    className="w-full border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase text-[var(--ink-muted)] mb-1.5">
                    Requested Space / Budget / Equipment
                  </label>
                  <input
                    type="text"
                    value={requestedResources}
                    onChange={(e) => setRequestedResources(e.target.value)}
                    placeholder="e.g., Seminar 101 bi-weekly + ₹3,500 component kit"
                    className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 border border-[var(--border)] font-mono text-xs uppercase cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 bg-[var(--accent)] text-[var(--accent-ink)] px-4 py-2 font-mono text-xs uppercase font-semibold cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {submitting ? 'Sending...' : 'Submit Proposal'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
