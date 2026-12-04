'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar as CalendarIcon, Check, Clock, MapPin, Users } from 'lucide-react';
import { usePortal } from '@/components/shell/PortalContext';
import {
  BATCHES,
  EVENT_CATEGORIES,
  type CampusEventDTO,
} from '@/lib/types';

export function CalendarHub({
  initialEvents,
}: {
  initialEvents: CampusEventDTO[];
}) {
  const { user, openAuthModal, subscribeRealtime, pushToast } = usePortal();
  const [events, setEvents] = useState<CampusEventDTO[]>(initialEvents);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedBatch, setSelectedBatch] = useState<string>('All');
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const reload = useCallback(async () => {
    const res = await fetch('/api/events', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { events: CampusEventDTO[] };
      setEvents(data.events);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/events', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { events: CampusEventDTO[] } | null) => {
        if (active && data) {
          setEvents(data.events);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    return subscribeRealtime((msg) => {
      if (msg.type.startsWith('event:')) {
        void reload();
      }
    });
  }, [subscribeRealtime, reload]);

  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (selectedCategory !== 'All' && e.category !== selectedCategory)
        return false;
      if (
        selectedBatch !== 'All' &&
        e.batchScope !== 'All Cohorts' &&
        e.batchScope !== selectedBatch
      )
        return false;
      if (selectedDay !== null) {
        const d = new Date(e.startAt);
        if (d.getMonth() === 11 && d.getDate() !== selectedDay) return false;
      }
      return true;
    });
  }, [events, selectedBatch, selectedCategory, selectedDay]);

  const decEventDays = useMemo(() => {
    const map = new Map<number, number>();
    for (const ev of events) {
      const d = new Date(ev.startAt);
      if (d.getFullYear() === 2026 && d.getMonth() === 11) {
        map.set(d.getDate(), (map.get(d.getDate()) ?? 0) + 1);
      }
    }
    return map;
  }, [events]);

  const handleRsvp = async (eventId: string) => {
    if (!user) {
      openAuthModal();
      return;
    }
    const res = await fetch(`/api/events/${eventId}/rsvp`, {
      method: 'POST',
    });
    if (res.ok) {
      const data = (await res.json()) as {
        eventId: string;
        rsvpCount: number;
        hasRsvped: boolean;
      };
      setEvents((prev) =>
        prev.map((e) =>
          e.id === data.eventId
            ? { ...e, rsvpCount: data.rsvpCount, hasRsvped: data.hasRsvped }
            : e
        )
      );
      pushToast(
        'CALENDAR',
        data.hasRsvped ? 'RSVP confirmed on your NST calendar.' : 'RSVP removed.',
        'accent'
      );
    }
  };

  // Dec 2026 starts on Tuesday (weekday index 2 -> offset 2 for Sun-Sat)
  const decDays = Array.from({ length: 31 }, (_, i) => i + 1);

  return (
    <div className="space-y-8">
      <section className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6 sm:p-8">
        <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)]">
          03 / CAMPUS EVENTS & SHARED CALENDAR
        </div>
        <div className="mt-3 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-none">
            Shared Campus Traditions &amp; Sprints
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ink-muted)] max-w-md leading-relaxed">
            Unified master schedule of NST fests, inter-collegiate ICPC mocks, club labs, and open consultations.
          </p>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {['All', ...EVENT_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 px-3 py-1.5 border font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                selectedCategory === cat
                  ? 'border-[var(--border-strong)] bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                  : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter events by cohort"
            value={selectedBatch}
            onChange={(e) => setSelectedBatch(e.target.value)}
            className="border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-mono text-[11px] uppercase"
          >
            <option value="All">All Cohorts</option>
            {BATCHES.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          {selectedDay !== null && (
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="px-2.5 py-1.5 border border-[var(--accent)] text-[var(--accent)] font-mono text-[10px] uppercase cursor-pointer"
            >
              Clear Dec {selectedDay}
            </button>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Compact December 2026 Swiss Grid Matrix */}
        <aside className="lg:col-span-4 border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-5">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
            <div className="font-display font-bold text-lg">December 2026</div>
            <span className="font-mono text-[10px] uppercase px-2 py-0.5 border border-[var(--border)]">
              WINTER TERM
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1 mt-3 text-center font-mono text-[10px] text-[var(--ink-muted)]">
            {['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 mt-1">
            <div className="aspect-square" />
            <div className="aspect-square" />
            {decDays.map((day) => {
              const count = decEventDays.get(day) ?? 0;
              const isSelected = selectedDay === day;
              const isToday = day === 1;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(isSelected ? null : day)}
                  className={`aspect-square border flex flex-col items-center justify-center relative font-mono text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] font-bold'
                      : count > 0
                        ? 'border-[var(--border-strong)] bg-[var(--surface)] hover:border-[var(--accent)] font-semibold'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
                  }`}
                >
                  <span>{day}</span>
                  {count > 0 && !isSelected && (
                    <span className="h-1 w-1 rounded-full bg-[var(--accent)] mt-0.5" />
                  )}
                  {isToday && (
                    <span className="absolute top-0.5 right-1 text-[7px] text-[var(--accent)]">
                      •
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-3 border-t border-[var(--border)] font-mono text-[10px] text-[var(--ink-muted)] flex items-center justify-between">
            <span>CLICK DATE TO FILTER</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              EVENT DAY
            </span>
          </div>
        </aside>

        {/* Right: Chronological Editorial Schedule */}
        <section className="lg:col-span-8 border border-[var(--border-strong)] bg-[var(--surface-elevated)] divide-y divide-[var(--border)]">
          {filteredEvents.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--ink-muted)]">
              No scheduled campus events match the active filters.
            </div>
          ) : (
            filteredEvents.map((ev) => {
              const start = new Date(ev.startAt);
              return (
                <article
                  key={ev.id}
                  className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start hover:bg-[var(--surface)]/40 transition-colors"
                >
                  <div className="sm:col-span-3 border border-[var(--border)] bg-[var(--surface)] p-3">
                    <div className="font-mono text-[10px] uppercase text-[var(--accent)] font-semibold">
                      {ev.category}
                    </div>
                    <div className="font-display text-2xl font-extrabold mt-1 leading-none">
                      {start.toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                      })}
                    </div>
                    <div className="font-mono text-[10px] text-[var(--ink-muted)] mt-2 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {start.toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>

                  <div className="sm:col-span-9 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-mono text-[10px]">
                        <span className="px-1.5 py-0.5 border border-[var(--border-strong)]">
                          {ev.eventCode}
                        </span>
                        <span className="text-[var(--ink-muted)]">
                          {ev.batchScope}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                        HOST: {ev.organizer}
                      </span>
                    </div>

                    <h2 className="font-display text-xl font-bold tracking-tight">
                      {ev.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--ink-muted)] leading-relaxed">
                      {ev.description}
                    </p>

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-4 text-xs text-[var(--ink-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" />
                          {ev.venue}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                          <Users className="h-3.5 w-3.5" />
                          {ev.rsvpCount} GOING
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleRsvp(ev.id)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 border font-mono text-[10px] uppercase tracking-wider font-semibold active:scale-[0.98] transition-colors cursor-pointer ${
                          ev.hasRsvped
                            ? 'border-[var(--resolved)] bg-[var(--resolved)] text-white'
                            : 'border-[var(--border-strong)] bg-[var(--bg)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] hover:border-[var(--accent)]'
                        }`}
                      >
                        {ev.hasRsvped ? (
                          <>
                            <Check className="h-3 w-3" />
                            RSVP&apos;d
                          </>
                        ) : (
                          <>
                            <CalendarIcon className="h-3 w-3" />
                            RSVP / Save
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
