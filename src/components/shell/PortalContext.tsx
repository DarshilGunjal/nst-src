'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { PublicUser, RealtimeMessage } from '@/lib/types';

export type ThemeMode = 'alabaster' | 'obsidian';

const THEME_STORAGE_KEY = 'nst_src_theme';
const THEME_EVENT = 'nst-src-theme-change';

function subscribeTheme(onChange: () => void): () => void {
  const handleStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) onChange();
  };
  window.addEventListener('storage', handleStorage);
  window.addEventListener(THEME_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(THEME_EVENT, onChange);
  };
}

function getThemeSnapshot(): ThemeMode {
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  return saved === 'obsidian' ? 'obsidian' : 'alabaster';
}

function getThemeServerSnapshot(): ThemeMode {
  return 'alabaster';
}

interface ToastItem {
  id: string;
  tag: string;
  message: string;
  tone?: 'accent' | 'neutral';
}

interface PortalContextValue {
  user: PublicUser | null;
  personas: PublicUser[];
  allowedDomains: string[];
  authLoading: boolean;
  theme: ThemeMode;
  toggleTheme: () => void;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  raiseModalOpen: boolean;
  openRaiseModal: () => void;
  closeRaiseModal: () => void;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
  switchPersona: (userId: string) => Promise<void>;
  realtimeConnected: boolean;
  lastRealtimeEvent: RealtimeMessage | null;
  subscribeRealtime: (fn: (msg: RealtimeMessage) => void) => () => void;
  pushToast: (tag: string, message: string, tone?: 'accent' | 'neutral') => void;
}

const PortalContext = createContext<PortalContextValue | null>(null);

export function PortalProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [personas, setPersonas] = useState<PublicUser[]>([]);
  const [allowedDomains, setAllowedDomains] = useState<string[]>([
    'adypu.edu.in',
    'nst.adypu.edu.in',
    'newtonschool.co',
    'nst.edu.in',
  ]);
  const [authLoading, setAuthLoading] = useState(true);
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [raiseModalOpen, setRaiseModalOpen] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [lastRealtimeEvent, setLastRealtimeEvent] =
    useState<RealtimeMessage | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const listenersRef = useRef<Set<(msg: RealtimeMessage) => void>>(new Set());

  const pushToast = useCallback(
    (tag: string, message: string, tone: 'accent' | 'neutral' = 'neutral') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tag, message, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/session', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as {
          user: PublicUser | null;
          personas: PublicUser[];
          allowedDomains: string[];
        };
        setUser(data.user);
        setPersonas(data.personas ?? []);
        if (data.allowedDomains?.length) {
          setAllowedDomains(data.allowedDomains);
        }
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/session', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            user: PublicUser | null;
            personas: PublicUser[];
            allowedDomains: string[];
          } | null
        ) => {
          if (active && data) {
            setUser(data.user);
            setPersonas(data.personas ?? []);
            if (data.allowedDomains?.length) {
              setAllowedDomains(data.allowedDomains);
            }
          }
        }
      )
      .catch(() => {})
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = theme === 'alabaster' ? 'obsidian' : 'alabaster';
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    document.documentElement.dataset.theme = next;
    window.dispatchEvent(new Event(THEME_EVENT));
  }, [theme]);

  useEffect(() => {
    const es = new EventSource('/api/realtime');
    es.onopen = () => setRealtimeConnected(true);
    es.onerror = () => setRealtimeConnected(false);
    es.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as RealtimeMessage;
        if (parsed.type === 'connected') {
          setRealtimeConnected(true);
          return;
        }
        setLastRealtimeEvent(parsed);
        listenersRef.current.forEach((fn) => fn(parsed));
      } catch {
        // Ignore keepalive or malformed frame
      }
    };
    return () => {
      es.close();
    };
  }, []);

  const subscribeRealtime = useCallback(
    (fn: (msg: RealtimeMessage) => void) => {
      listenersRef.current.add(fn);
      return () => {
        listenersRef.current.delete(fn);
      };
    },
    []
  );

  const signOut = useCallback(async () => {
    await fetch('/api/auth/session', { method: 'DELETE' });
    setUser(null);
    pushToast('AUTH', 'Signed out of NST SRC portal.');
  }, [pushToast]);

  const switchPersona = useCallback(
    async (userId: string) => {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'persona', userId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { user: PublicUser };
        setUser(data.user);
        setAuthModalOpen(false);
        pushToast(
          data.user.role === 'src_admin' ? 'SRC ADMIN' : 'NST VERIFIED',
          `Active session: ${data.user.name} (${data.user.batch})`,
          'accent'
        );
      }
    },
    [pushToast]
  );

  return (
    <PortalContext.Provider
      value={{
        user,
        personas,
        allowedDomains,
        authLoading,
        theme,
        toggleTheme,
        authModalOpen,
        openAuthModal: () => setAuthModalOpen(true),
        closeAuthModal: () => setAuthModalOpen(false),
        raiseModalOpen,
        openRaiseModal: () => setRaiseModalOpen(true),
        closeRaiseModal: () => setRaiseModalOpen(false),
        refreshSession,
        signOut,
        switchPersona,
        realtimeConnected,
        lastRealtimeEvent,
        subscribeRealtime,
        pushToast,
      }}
    >
      {children}

      {/* Editorial Toast Stack */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[80] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3.5 py-2.5 flex items-start gap-3"
          >
            <span
              className={`font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 shrink-0 ${
                t.tone === 'accent'
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'border border-[var(--border-strong)] text-[var(--ink)]'
              }`}
            >
              {t.tag}
            </span>
            <p className="text-xs leading-snug text-[var(--ink)]">{t.message}</p>
          </div>
        ))}
      </div>
    </PortalContext.Provider>
  );
}

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error('usePortal must be used inside PortalProvider');
  }
  return ctx;
}
