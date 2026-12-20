'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Columns3, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { useBook, useDerived } from '@/lib/data/store';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { BookingDetail, NewBookingDialog } from '@/components/booking-dialog';
import { addDays, businessHourRange, dayKey, dayLabel, durationOf, minutesInZone, overlaps, timeLabel, todayKey, weekStart, WEEKDAYS, zonedToUtc } from '@/lib/booking';
import { cn, money2 } from '@/lib/utils';
import type { Booking } from '@/lib/types';

const ROW_H = 52;

export default function CalendarPage() {
  const { db, business, update, logActivity } = useBook();
  const d = useDerived();
  const tz = business?.timezone ?? 'Africa/Cairo';
  const currency = business?.currency ?? 'USD';

  const [mode, setMode] = useState<'week' | 'day'>('week');
  const [anchor, setAnchor] = useState<string>(todayKey(tz));
  const [staffFilter, setStaffFilter] = useState<string>('all');
  const [selected, setSelected] = useState<Booking | null>(null);
  const [creating, setCreating] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);

  const activeStaff = db.staff.filter((s) => s.active);
  const visibleStaff = staffFilter === 'all' ? activeStaff : activeStaff.filter((s) => s.id === staffFilter);
  const hours = businessHourRange(db.availability, visibleStaff.map((s) => s.id));

  const weekKey = weekStart(anchor);
  const days = mode === 'week' ? Array.from({ length: 7 }).map((_, i) => addDays(weekKey, i)) : [anchor];

  const columns = useMemo(() => {
    if (mode === 'week') return days.map((key) => ({ key, label: dayLabel(key, tz, { weekday: 'short' }), sub: dayLabel(key, tz, { month: 'short', day: 'numeric' }), staffId: null as string | null }));
    return visibleStaff.map((s) => ({ key: anchor, label: s.name.split(' ')[0], sub: s.title ?? '', staffId: s.id as string | null }));
  }, [mode, days, visibleStaff, anchor, tz]);

  const bookingsFor = (key: string, staffId: string | null) =>
    d.bookingsOn(key).filter((b) => (staffId ? b.staff_id === staffId : true)).filter((b) => b.status !== 'cancelled');

  const dragRef = useRef<{ id: string; x: number; y: number; active: boolean } | null>(null);
  const justDragged = useRef(false);

  const moveTo = useCallback(async (bookingId: string, column: { key: string; staffId: string | null }, clientY: number, rect: DOMRect) => {
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) return;
    const offsetY = clientY - rect.top;
    const step = business?.slot_step_min ?? 15;
    const minutes = Math.round((hours.start * 60 + (offsetY / ROW_H) * 60) / step) * step;
    const clamped = Math.max(hours.start * 60, Math.min(hours.end * 60 - durationOf(booking), minutes));
    const [y, m, dd] = column.key.split('-').map(Number);
    const start = zonedToUtc(y, m, dd, Math.floor(clamped / 60), clamped % 60, tz);
    const end = new Date(start.getTime() + durationOf(booking) * 60000);
    const staffId = column.staffId ?? booking.staff_id;
    if (start.getTime() === new Date(booking.starts_at).getTime() && staffId === booking.staff_id) return;
    const clash = db.bookings.some((b) =>
      b.id !== booking.id && b.staff_id === staffId &&
      ['pending', 'confirmed', 'completed'].includes(b.status) &&
      overlaps(start, end, new Date(b.starts_at), new Date(b.ends_at)));
    if (clash) { toast.error('That staff member already has a booking at that time'); return; }
    const ok = await update('bookings', booking.id, {
      starts_at: start.toISOString(), ends_at: end.toISOString(), staff_id: staffId, rescheduled_from: booking.id,
    });
    if (ok) {
      toast.success(`Moved ${booking.reference} to ${dayLabel(start, tz)} ${timeLabel(start, tz)}`);
      logActivity('booking', `${booking.reference} moved to ${dayLabel(start, tz)} at ${timeLabel(start, tz)}`, booking.id);
    }
  }, [db.bookings, business?.slot_step_min, hours.start, hours.end, tz, update, logActivity]);

  const startDrag = (e: React.PointerEvent, booking: Booking) => {
    if (e.button !== 0) return;
    dragRef.current = { id: booking.id, x: e.clientX, y: e.clientY, active: false };
    const move = (ev: PointerEvent) => {
      const d0 = dragRef.current;
      if (!d0) return;
      if (!d0.active && Math.hypot(ev.clientX - d0.x, ev.clientY - d0.y) > 4) { d0.active = true; setDragId(d0.id); }
    };
    const up = async (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      const d0 = dragRef.current;
      dragRef.current = null;
      setDragId(null);
      if (!d0 || !d0.active) return;
      justDragged.current = true;
      setTimeout(() => { justDragged.current = false; }, 300);
      const col = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest('[data-col]') as HTMLElement | null;
      if (!col) return;
      await moveTo(d0.id, { key: col.dataset.col as string, staffId: col.dataset.staff || null }, ev.clientY, col.getBoundingClientRect());
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
  };

  // open hours for the column, drawn behind the appointments so free time is obvious
  const freeBands = (key: string, staffId: string | null) => {
    const weekday = new Date(`${key}T12:00:00Z`).getUTCDay();
    const ids = staffId ? [staffId] : visibleStaff.map((s) => s.id);
    const rows = db.availability.filter((a) => ids.includes(a.staff_id) && a.weekday === weekday);
    return rows
      .map((r) => {
        const startMin = Math.max(r.start_min, hours.start * 60);
        const endMin = Math.min(r.end_min, hours.end * 60);
        if (endMin <= startMin) return null;
        return { top: ((startMin - hours.start * 60) / 60) * ROW_H, height: ((endMin - startMin) / 60) * ROW_H };
      })
      .filter(Boolean) as { top: number; height: number }[];
  };

  const shift = (dir: number) => setAnchor((a) => addDays(a, mode === 'week' ? dir * 7 : dir));

  return (
    <>
      <PageHeader
        eyebrow="Calendar"
        title={mode === 'week'
          ? `${dayLabel(days[0], tz, { month: 'short', day: 'numeric' })} – ${dayLabel(days[6], tz, { month: 'short', day: 'numeric' })}`
          : dayLabel(anchor, tz, { weekday: 'long', month: 'long', day: 'numeric' })}
        description="Drag a booking to move it. Click one to reschedule, complete, cancel or charge a no-show."
        actions={
          <>
            <div className="flex items-center rounded-btn border border-line bg-surface p-0.5">
              <button onClick={() => setMode('week')} className={cn('flex h-8 items-center gap-1.5 rounded-[9px] px-2.5 text-[12px] font-semibold transition-colors', mode === 'week' ? 'bg-charcoal text-white' : 'text-muted hover:text-charcoal')}><CalendarDays className="h-3.5 w-3.5" /> Week</button>
              <button onClick={() => setMode('day')} className={cn('flex h-8 items-center gap-1.5 rounded-[9px] px-2.5 text-[12px] font-semibold transition-colors', mode === 'day' ? 'bg-charcoal text-white' : 'text-muted hover:text-charcoal')}><Columns3 className="h-3.5 w-3.5" /> Day</button>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="iconSm" onClick={() => shift(-1)} aria-label="Previous"><ChevronLeft className="h-4 w-4" /></Button>
              <Button variant="outline" size="sm" onClick={() => setAnchor(todayKey(tz))}>Today</Button>
              <Button variant="outline" size="iconSm" onClick={() => shift(1)} aria-label="Next"><ChevronRight className="h-4 w-4" /></Button>
            </div>
            <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New booking</Button>
          </>
        }
      />

      <NextUp bookings={db.bookings} staffName={(id) => d.staffById[id]?.name ?? 'the team'} serviceName={(id) => d.serviceById[id]?.name ?? 'Appointment'} tz={tz} onOpen={setSelected} />

      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <button onClick={() => setStaffFilter('all')} className={cn('rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors', staffFilter === 'all' ? 'border-charcoal bg-charcoal text-white' : 'border-line bg-surface text-muted hover:text-charcoal')}>Everyone</button>
        {activeStaff.map((s) => (
          <button key={s.id} onClick={() => setStaffFilter(s.id)} className={cn('flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition-colors', staffFilter === s.id ? 'border-charcoal bg-charcoal text-white' : 'border-line bg-surface text-muted hover:text-charcoal')}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
            {s.name}
          </button>
        ))}
        <Badge tone="outline" className="ml-auto">{mode === 'week' ? '7 days' : '1 day'} · {hours.start}:00–{hours.end}:00 {tz.split('/')[1]?.replace('_', ' ')}</Badge>
      </div>

      <div key={`${mode}-${weekKey}`} className="animate-fade-in overflow-hidden rounded-card border border-line bg-surface shadow-card">
        <div className="flex border-b border-line">
          <div className="w-[62px] shrink-0 border-r border-line bg-canvas/50" />
          {columns.map((c) => (
            <div key={`${c.key}-${c.staffId ?? 'all'}`} className={cn('flex-1 border-r border-line px-2 py-2 text-center last:border-r-0', c.key === todayKey(tz) && 'bg-primary-soft/40')}>
              <p className="text-[12px] font-semibold text-charcoal">{c.label}</p>
              <p className="text-[10.5px] text-subtle">{c.sub}</p>
            </div>
          ))}
        </div>

        <div className="relative flex max-h-[calc(100vh-300px)] overflow-y-auto">
          <div className="w-[62px] shrink-0 border-r border-line bg-canvas/40">
            {Array.from({ length: hours.end - hours.start }).map((_, i) => (
              <div key={i} style={{ height: ROW_H }} className="relative border-b border-line/70">
                <span className="absolute -top-2 right-2 text-[10.5px] font-medium text-subtle">{((hours.start + i) % 12 === 0 ? 12 : (hours.start + i) % 12)}{hours.start + i < 12 ? 'am' : 'pm'}</span>
              </div>
            ))}
          </div>

          {columns.map((c) => {
            const rows = bookingsFor(c.key, c.staffId);
            return (
              <div
                key={`${c.key}-${c.staffId ?? 'all'}`}
                data-col={c.key}
                data-staff={c.staffId ?? ''}
                className={cn('relative flex-1 border-r border-line last:border-r-0', c.key === todayKey(tz) && 'bg-primary-soft/30')}
              >
                {Array.from({ length: hours.end - hours.start }).map((_, i) => (
                  <div key={i} style={{ height: ROW_H }} className="border-b border-line/70" />
                ))}
                {/* open hours, so free time reads as clearly as booked time */}
                {freeBands(c.key, c.staffId).map((band) => (
                  <div
                    key={`${band.top}-${band.height}`}
                    className="pointer-events-none absolute inset-x-0.5 rounded-[7px] border border-dashed border-[#0F9D83]/25 bg-[#BFE9DC]/25"
                    style={{ top: band.top, height: band.height }}
                  />
                ))}
                {rows.map((b) => {
                  const top = ((minutesInZone(b.starts_at, tz) - hours.start * 60) / 60) * ROW_H;
                  const height = Math.max(26, (durationOf(b) / 60) * ROW_H - 2);
                  const staff = d.staffById[b.staff_id];
                  const svc = d.serviceById[b.service_id];
                  const cust = d.customerById[b.customer_id];
                  const color = staff?.color ?? '#7657E8';
                  return (
                    <button
                      key={b.id}
                      onPointerDown={(e) => startDrag(e, b)}
                      onClick={() => { if (justDragged.current) return; setSelected(b); }}
                      style={{ top, height, borderLeftColor: color, background: `${color}14` }}
                      className={cn(
                        'absolute inset-x-1 cursor-grab touch-none overflow-hidden rounded-[7px] border-l-[3px] px-1.5 py-1 text-left shadow-[0_1px_2px_rgba(22,78,69,0.08)] transition-shadow hover:shadow-lift active:cursor-grabbing',
                        b.status === 'pending' && 'ring-1 ring-[#E0A24A]/60',
                        b.status === 'completed' && 'opacity-75',
                        dragId === b.id && 'opacity-40',
                      )}
                      title={`${cust?.name} · ${svc?.name} · ${timeLabel(b.starts_at, tz)}`}
                    >
                      <p className="truncate text-[10.5px] font-semibold text-charcoal">{timeLabel(b.starts_at, tz)} {cust?.name}</p>
                      {height > 34 ? <p className="truncate text-[10px] text-muted">{svc?.name}</p> : null}
                      {height > 52 ? <p className="truncate text-[10px] text-subtle">{money2(b.price, currency)} · {staff?.name?.split(' ')[0]}</p> : null}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-subtle">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" /> confirmed</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#E0A24A]" /> pending</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#3E9C6B]" /> completed</span>
        <span>Drag a block to another time to move it. Double-check the toast for conflicts.</span>
      </div>

      <BookingDetail booking={selected} open={Boolean(selected)} onClose={() => setSelected(null)} />
      <NewBookingDialog open={creating} onOpenChange={setCreating} defaults={{ dateKey: anchor }} />
    </>
  );
}


function NextUp({ bookings, staffName, serviceName, tz, onOpen }: {
  bookings: Booking[];
  staffName: (id: string) => string;
  serviceName: (id: string) => string;
  tz: string;
  onOpen: (b: Booking) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const next = bookings
    .filter((b) => (b.status === 'confirmed' || b.status === 'pending') && new Date(b.starts_at).getTime() > now)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];

  if (!next) return null;
  const ms = new Date(next.starts_at).getTime() - now;
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.round((ms % 3600000) / 60000);
  const label = hours >= 24 ? `in ${Math.round(hours / 24)} days` : hours > 0 ? `in ${hours}h ${minutes}m` : `in ${Math.max(1, minutes)}m`;

  return (
    <button onClick={() => onOpen(next)} className="mb-3 flex w-full items-center gap-3 rounded-card border border-primary/25 bg-primary-soft/60 px-4 py-2.5 text-left transition-colors hover:bg-primary-soft">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-pulse-dot rounded-full bg-primary" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
      </span>
      <span className="text-[12.5px] font-semibold text-charcoal">Next appointment {label}</span>
      <span className="min-w-0 flex-1 truncate text-[12px] text-muted">
        {serviceName(next.service_id)} with {staffName(next.staff_id)} · {dayLabel(next.starts_at, tz)} {timeLabel(next.starts_at, tz)}
      </span>
      <span className="flex items-center gap-1 text-[11.5px] font-semibold text-primary-ink"><Clock className="h-3.5 w-3.5" /> open</span>
    </button>
  );
}
