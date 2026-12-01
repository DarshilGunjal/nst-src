'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldCheck, X, KeyRound, Mail, ArrowRight } from 'lucide-react';
import { usePortal } from '@/components/shell/PortalContext';
import { BATCHES, type Batch } from '@/lib/types';

export function AuthModal() {
  const {
    authModalOpen,
    closeAuthModal,
    personas,
    allowedDomains,
    refreshSession,
    switchPersona,
    pushToast,
  } = usePortal();

  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [batch, setBatch] = useState<Batch>('Turing');
  const [hostelBlock, setHostelBlock] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request_otp',
          email,
          name,
          batch,
          hostelBlock,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        devPreviewCode?: string;
      };
      if (!res.ok) {
        setError(data.error ?? 'Unable to issue verification code.');
        return;
      }
      setDevPreviewCode(data.devPreviewCode ?? null);
      setStep('otp');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify_otp',
          email,
          code: otpCode,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Verification failed.');
        return;
      }
      await refreshSession();
      pushToast('NST AUTH', `Verified & signed in as ${email}`, 'accent');
      setStep('email');
      setOtpCode('');
      setDevPreviewCode(null);
      closeAuthModal();
    } finally {
      setSubmitting(false);
    }
  };

  const studentPersonas = personas.filter((p) => p.role === 'student');
  const adminPersonas = personas.filter((p) => p.role === 'src_admin');

  return (
    <AnimatePresence>
      {authModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4"
          onClick={closeAuthModal}
        >
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] text-[var(--ink)] max-h-[90vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="h-2.5 w-2.5 bg-[var(--accent)]" />
                <span className="font-mono text-[11px] uppercase tracking-[0.14em]">
                  NST IDENTITY GATE · 2026–2030 COHORT
                </span>
              </div>
              <button
                type="button"
                onClick={closeAuthModal}
                aria-label="Close sign in dialog"
                className="p-1.5 border border-transparent hover:border-[var(--border-strong)] transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12">
              {/* Left: Official NST Email OTP Flow */}
              <div className="md:col-span-7 p-6 border-b md:border-b-0 md:border-r border-[var(--border)]">
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Student Email Verification
                </h2>
                <p className="mt-1.5 text-xs text-[var(--ink-muted)] leading-relaxed">
                  Restricted strictly to verified institutional domains:{' '}
                  <span className="font-mono text-[var(--ink)]">
                    {allowedDomains.map((d) => `@${d}`).join(' · ')}
                  </span>
                </p>

                {error && (
                  <div className="mt-4 border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--ink)]">
                    <span className="font-mono font-semibold text-[var(--accent)] mr-2">
                      ERR
                    </span>
                    {error}
                  </div>
                )}

                {step === 'email' ? (
                  <form onSubmit={handleRequestOtp} className="mt-5 space-y-4">
                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                        NST Student Email *
                      </label>
                      <div className="relative">
                        <Mail className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name.surname@nst.rishihood.edu.in"
                          className="w-full border border-[var(--border-strong)] bg-[var(--bg)] pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Your Name"
                          className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                          Cohort Batch *
                        </label>
                        <select
                          value={batch}
                          onChange={(e) => setBatch(e.target.value as Batch)}
                          className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                        >
                          {BATCHES.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                        Hostel / Block (Optional)
                      </label>
                      <input
                        type="text"
                        value={hostelBlock}
                        onChange={(e) => setHostelBlock(e.target.value)}
                        placeholder="e.g., Hostel B · 204"
                        className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full flex items-center justify-center gap-2 bg-[var(--ink)] text-[var(--bg)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] px-4 py-2.5 text-xs font-mono uppercase tracking-wider transition-colors active:scale-[0.985] cursor-pointer disabled:opacity-50"
                    >
                      {submitting ? 'Validating Domain...' : 'Send 6-Digit Verification Code'}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
                    {devPreviewCode && (
                      <div className="border border-[var(--border-strong)] bg-[var(--surface)] p-3">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                          Localhost NST Mail Inspector
                        </div>
                        <div className="mt-1 flex items-center justify-between">
                          <span className="text-xs">
                            Verification OTP for <strong className="font-mono">{email}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setOtpCode(devPreviewCode)}
                            className="font-mono text-sm font-bold px-2 py-0.5 bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
                            title="Click to autofill OTP"
                          >
                            {devPreviewCode}
                          </button>
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                        Enter 6-Digit OTP *
                      </label>
                      <div className="relative">
                        <KeyRound className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
                        <input
                          type="text"
                          required
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder="000000"
                          className="w-full border border-[var(--border-strong)] bg-[var(--bg)] pl-9 pr-3 py-2 font-mono text-base tracking-[0.25em] focus:outline-none focus:border-[var(--accent)]"
                        />
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setStep('email');
                          setError(null);
                        }}
                        className="px-3 py-2.5 border border-[var(--border)] text-xs font-mono uppercase tracking-wider hover:border-[var(--border-strong)] cursor-pointer"
                      >
                        Back
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="flex-1 bg-[var(--accent)] text-[var(--accent-ink)] px-4 py-2.5 text-xs font-mono uppercase tracking-wider font-semibold active:scale-[0.985] cursor-pointer disabled:opacity-50"
                      >
                        {submitting ? 'Verifying...' : 'Verify & Open Session'}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Right: Localhost Instant Verified Personas */}
              <div className="md:col-span-5 p-6 bg-[var(--surface)]">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Localhost Quick Switch
                </div>
                <p className="mt-1.5 text-[11px] text-[var(--ink-muted)] leading-relaxed">
                  Test both student privacy flows and protected SRC Admin governance immediately with signed database sessions.
                </p>

                <div className="mt-4 space-y-2">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                    Cohort Students
                  </div>
                  {studentPersonas.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => void switchPersona(p.id)}
                      className="w-full text-left border border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)] px-3 py-2 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold group-hover:text-[var(--accent)] transition-colors">
                          {p.name}
                        </span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 border border-[var(--border)]">
                          {p.batch.toUpperCase()}
                        </span>
                      </div>
                      <div className="font-mono text-[10px] text-[var(--ink-muted)] truncate mt-0.5">
                        {p.email}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="mt-5 space-y-2">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent)]">
                    4 Elected SRC Admins
                  </div>
                  {adminPersonas.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => void switchPersona(p.id)}
                      className="w-full text-left border border-[var(--border-strong)] bg-[var(--surface-elevated)] hover:bg-[var(--ink)] hover:text-[var(--bg)] px-3 py-2 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{p.name}</span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[var(--accent)] text-[var(--accent-ink)]">
                          SRC ADMIN
                        </span>
                      </div>
                      <div className="text-[10px] opacity-80 mt-0.5">
                        {p.portfolioTitle} · {p.batch}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
