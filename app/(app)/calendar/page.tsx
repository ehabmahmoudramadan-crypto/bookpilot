'use client';
import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Columns3 } from 'lucide-react';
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

  const onDrop = async (e: React.DragEvent<HTMLDivElement>, column: { key: string; staffId: string | null }) => {
    e.preventDefault();
    const id = dragId || e.dataTransfer.getData('text/plain');
    setDragId(null);
    const booking = db.bookings.find((b) => b.id === id);
    if (!booking) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const offsetY = e.clientY - rect.top;
    const minutes = Math.round(((hours.start * 60 + (offsetY / ROW_H) * 60) / (business?.slot_step_min ?? 15))) * (business?.slot_step_min ?? 15);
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

      <div className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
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
                className={cn('relative flex-1 border-r border-line last:border-r-0', c.key === todayKey(tz) && 'bg-primary-soft/20')}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => onDrop(e, c)}
              >
                {Array.from({ length: hours.end - hours.start }).map((_, i) => (
                  <div key={i} style={{ height: ROW_H }} className="border-b border-line/70" />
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
                      draggable
                      onDragStart={(e) => { setDragId(b.id); e.dataTransfer.setData('text/plain', b.id); }}
                      onDragEnd={() => setDragId(null)}
                      onClick={() => setSelected(b)}
                      style={{ top, height, borderLeftColor: color, background: `${color}14` }}
                      className={cn(
                        'absolute inset-x-1 cursor-grab overflow-hidden rounded-[7px] border-l-[3px] px-1.5 py-1 text-left transition-shadow hover:shadow-lift active:cursor-grabbing',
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
