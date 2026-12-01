'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Shield,
  LogOut,
  Menu,
  X,
  SunMedium,
  Moon,
  Radio,
  UserCheck,
} from 'lucide-react';
import { usePortal } from '@/components/shell/PortalContext';
import { AuthModal } from '@/components/auth/AuthModal';
import { RaiseConcernModal } from '@/components/issues/RaiseConcernModal';

const NAV_ITEMS = [
  { href: '/', code: '01', label: 'Voice & Issues' },
  { href: '/town-hall', code: '02', label: 'Town Hall' },
  { href: '/calendar', code: '03', label: 'Calendar' },
  { href: '/clubs', code: '04', label: 'Clubs' },
  { href: '/opportunities', code: '05', label: 'Opportunities' },
  { href: '/admin', code: '06', label: 'SRC Admin' },
] as const;

export function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    user,
    theme,
    toggleTheme,
    openAuthModal,
    openRaiseModal,
    signOut,
    realtimeConnected,
  } = usePortal();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Utility Strip */}
      <div className="border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:px-6 py-1.5">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
          <div className="flex items-center gap-3 truncate">
            <span className="text-[var(--ink)] font-semibold">
              NST ADYPU · STUDENT REPRESENTATIVE COUNCIL
            </span>
            <span className="hidden sm:inline">/</span>
            <span className="hidden sm:inline">COHORT 2026–2030</span>
            <span className="hidden md:inline">/</span>
            <span className="hidden md:inline">
              RAMANUJAN · TURING · HOPPER
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  realtimeConnected
                    ? 'bg-[var(--accent)] animate-pulse'
                    : 'bg-[var(--ink-muted)]'
                }`}
              />
              <Radio className="h-3 w-3 hidden sm:block" />
              <span>{realtimeConnected ? 'LIVE SYNC' : 'CONNECTING'}</span>
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Alabaster or Obsidian surface theme"
              className="inline-flex items-center gap-1.5 border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-0.5 text-[var(--ink)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            >
              {theme === 'alabaster' ? (
                <>
                  <Moon className="h-2.5 w-2.5" />
                  <span>OBSIDIAN</span>
                </>
              ) : (
                <>
                  <SunMedium className="h-2.5 w-2.5" />
                  <span>ALABASTER</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Primary Swiss Architectural Header */}
      <header className="sticky top-0 z-50 border-b border-[var(--border-strong)] bg-[var(--bg)]/95 backdrop-blur-sm">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand Monogram */}
          <Link
            href="/"
            className="flex items-center gap-3 group shrink-0"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div className="h-9 w-9 border border-[var(--border-strong)] bg-[var(--ink)] text-[var(--bg)] flex items-center justify-center font-display font-extrabold text-sm tracking-tighter group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-ink)] group-hover:border-[var(--accent)] transition-colors">
              SRC
            </div>
            <div className="leading-none">
              <div className="font-display font-bold text-sm tracking-tight">
                NST ADYPU SRC
              </div>
              <div className="font-mono text-[10px] text-[var(--ink-muted)] tracking-wider mt-0.5">
                PUNE CAMPUS PORTAL
              </div>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center border-x border-[var(--border)] h-full"
          >
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);
              const isAdmin = item.href === '/admin';
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative h-full px-4 flex items-center gap-2 text-xs font-medium border-r last:border-r-0 border-[var(--border)] transition-colors ${
                    active
                      ? 'text-[var(--ink)] bg-[var(--surface)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)]/50'
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-60">
                    {item.code}
                  </span>
                  <span className={isAdmin ? 'inline-flex items-center gap-1' : ''}>
                    {isAdmin && <Shield className="h-3 w-3 text-[var(--accent)]" />}
                    {item.label}
                  </span>
                  {active && (
                    <motion.span
                      layoutId="src-nav-indicator"
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute bottom-0 left-0 right-0 h-[2px] bg-[var(--accent)]"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            {user ? (
              <div className="hidden sm:flex items-center gap-2 border border-[var(--border-strong)] bg-[var(--surface-elevated)] pl-2.5 pr-1.5 py-1">
                <UserCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
                <div className="leading-none">
                  <div className="text-[11px] font-semibold flex items-center gap-1.5">
                    <span>{user.name}</span>
                    {user.role === 'src_admin' && (
                      <span className="font-mono text-[9px] px-1 py-0.5 bg-[var(--accent)] text-[var(--accent-ink)]">
                        ADMIN
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[9px] text-[var(--ink-muted)] mt-0.5">
                    {user.batch.toUpperCase()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openAuthModal}
                  className="ml-1 px-1.5 py-1 font-mono text-[9px] uppercase border border-[var(--border)] hover:border-[var(--border-strong)] cursor-pointer"
                  title="Switch NST Account"
                >
                  Switch
                </button>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  aria-label="Sign out"
                  className="p-1 text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                  title="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openAuthModal}
                className="hidden sm:inline-flex items-center gap-1.5 border border-[var(--border-strong)] bg-[var(--surface-elevated)] hover:bg-[var(--ink)] hover:text-[var(--bg)] px-3 py-2 font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer"
              >
                NST Sign In
              </button>
            )}

            <button
              type="button"
              onClick={openRaiseModal}
              className="inline-flex items-center gap-1.5 bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-2 font-mono text-[11px] uppercase tracking-wider font-semibold hover:brightness-105 active:scale-[0.985] transition-all cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span className="hidden xs:inline sm:inline">Raise Concern</span>
              <span className="sm:hidden">Report</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 border border-[var(--border-strong)] bg-[var(--surface-elevated)] cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="lg:hidden overflow-hidden border-t border-[var(--border)] bg-[var(--surface-elevated)]"
            >
              <div className="p-4 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const active =
                    item.href === '/'
                      ? pathname === '/'
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center justify-between px-3 py-2.5 border text-sm ${
                        active
                          ? 'border-[var(--border-strong)] bg-[var(--ink)] text-[var(--bg)]'
                          : 'border-[var(--border)] bg-[var(--bg)]'
                      }`}
                    >
                      <span className="font-medium">{item.label}</span>
                      <span className="font-mono text-[10px] opacity-75">
                        {item.code}
                      </span>
                    </Link>
                  );
                })}

                <div className="pt-3 mt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
                  {user ? (
                    <>
                      <div className="text-xs">
                        <div className="font-semibold">{user.name}</div>
                        <div className="font-mono text-[10px] text-[var(--ink-muted)]">
                          {user.batch} · {user.role === 'src_admin' ? 'SRC Admin' : 'Student'}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            openAuthModal();
                          }}
                          className="px-2.5 py-1.5 border border-[var(--border-strong)] font-mono text-[10px] uppercase cursor-pointer"
                        >
                          Switch
                        </button>
                        <button
                          type="button"
                          onClick={() => void signOut()}
                          className="px-2.5 py-1.5 border border-[var(--border)] font-mono text-[10px] uppercase cursor-pointer"
                        >
                          Out
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        openAuthModal();
                      }}
                      className="w-full py-2.5 border border-[var(--border-strong)] bg-[var(--ink)] text-[var(--bg)] font-mono text-xs uppercase tracking-wider cursor-pointer"
                    >
                      Sign In with NST Student Email
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>

      {/* Editorial Footer */}
      <footer className="border-t border-[var(--border-strong)] bg-[var(--surface)] mt-12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-5">
            <div className="font-display font-bold text-lg tracking-tight">
              NST ADYPU Student Representative Council
            </div>
            <p className="text-xs text-[var(--ink-muted)] mt-1.5 max-w-md leading-relaxed">
              Elected student governance body for the 2026–2030 Cohort at Newton School of Technology · ADYPU Campus, Pune across Ramanujan, Turing, and Hopper batches. Built for transparent escalation, verifiable outcomes, and cross-batch campus culture.
            </p>
          </div>
          <div className="md:col-span-4 font-mono text-[11px] space-y-1 text-[var(--ink-muted)]">
            <div className="text-[var(--ink)] font-semibold uppercase tracking-wider mb-1.5">
              Elected Representatives (4)
            </div>
            <div>Aarav Mehta · President (Ramanujan)</div>
            <div>Diya Kulkarni · VP Student Welfare (Turing)</div>
            <div>Kabir Sharma · Gen Sec Residential (Hopper)</div>
            <div>Meera Nair · Clubs & Culture (Ramanujan)</div>
          </div>
          <div className="md:col-span-3 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] md:text-right space-y-1">
            <div>NST ADYPU CAMPUS · PUNE</div>
            <div>TERM: AUG 2026 — JUL 2027</div>
            <div className="text-[var(--accent)]">SQLITE + REALTIME SSE + SUPABASE READY</div>
          </div>
        </div>
      </footer>

      <AuthModal />
      <RaiseConcernModal />
    </div>
  );
}
