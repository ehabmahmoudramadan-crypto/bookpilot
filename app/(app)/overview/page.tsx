'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CalendarDays, Clock, Plus, Sparkles, TrendingUp, UserX, Wallet } from 'lucide-react';
import { useBook, useDerived } from '@/lib/data/store';
import { PageHeader } from '@/components/page-header';
import { Stat } from '@/components/stat';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { BookingStatusBadge } from '@/components/status';
import { BookingsBar } from '@/components/charts';
import { BookingDetail, NewBookingDialog } from '@/components/booking-dialog';
import { addDays, dayLabel, isLive, timeLabel, todayKey, utilisationFor, weekStart, rangeFor, zonedToUtc } from '@/lib/booking';
import { money2, relative } from '@/lib/utils';
import type { Booking } from '@/lib/types';

export default function OverviewPage() {
  const { db, business, me } = useBook();
  const d = useDerived();
  const tz = business?.timezone ?? 'Africa/Cairo';
  const currency = business?.currency ?? 'USD';
  const [selected, setSelected] = useState<Booking | null>(null);
  const [creating, setCreating] = useState(false);

  const today = todayKey(tz);
  const todays = d.bookingsOn(today);
  const weekStartKey = weekStart(today);
  const weekFrom = rangeFor(weekStartKey, tz).from;
  const weekTo = rangeFor(addDays(weekStartKey, 7), tz).from;
  const monthFrom = rangeFor(today.slice(0, 8) + '01', tz).from;

  const stats = useMemo(() => {
    const completed = db.bookings.filter((b) => b.status === 'completed');
    const monthRevenue = completed
      .filter((b) => new Date(b.starts_at) >= monthFrom)
      .reduce((a, b) => a + d.paidFor(b.id), 0);
    const last30 = db.bookings.filter((b) => new Date(b.starts_at) >= new Date(Date.now() - 30 * 86400000));
    const noShows = db.bookings.filter((b) => b.status === 'no_show' && new Date(b.starts_at) >= new Date(Date.now() - 30 * 86400000));
    const noShowRate = last30.length ? Math.round((noShows.length / last30.length) * 100) : 0;
    const utilisation = utilisationFor({
      from: weekFrom, to: weekTo, tz,
      staffIds: db.staff.filter((s) => s.active).map((s) => s.id),
      availability: db.availability, bookings: db.bookings,
    });
    const pending = db.bookings.filter((b) => b.status === 'pending' && new Date(b.starts_at) > new Date());
    const unpaidDeposits = db.payments.filter((p) => p.status === 'due');
    return { monthRevenue, noShowRate, utilisation, pending, unpaidDeposits };
  }, [db, d, monthFrom, weekFrom, weekTo, tz]);

  const next7 = useMemo(() => {
    return Array.from({ length: 7 }).map((_, i) => {
      const key = addDays(today, i);
      const rows = d.bookingsOn(key).filter((b) => b.status !== 'cancelled');
      return { label: dayLabel(key, tz, { weekday: 'short' }), value: rows.length };
    });
  }, [db, today, tz]);

  const upcoming = db.bookings
    .filter((b) => isLive(b) && new Date(b.starts_at) >= new Date())
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .slice(0, 6);

  return (
    <>
      <PageHeader
        eyebrow={dayLabel(new Date(), tz, { weekday: 'long', month: 'long', day: 'numeric' })}
        title={`${greeting()}, ${me?.name?.split(' ')[0] ?? 'there'}`}
        description={`${todays.length} ${todays.length === 1 ? 'booking' : 'bookings'} today at ${business?.name ?? 'your studio'} · ${stats.pending.length} awaiting confirmation`}
        actions={
          <>
            <Button variant="outline" size="md" asChild><Link href="/calendar/"><CalendarDays className="h-4 w-4" /> Open calendar</Link></Button>
            <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New booking</Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Revenue this month" value={money2(stats.monthRevenue, currency)} sub="collected on completed bookings" icon={<Wallet className="h-4 w-4" />} tone="primary" />
        <Stat label="Utilisation this week" value={`${stats.utilisation}%`} sub="booked hours vs staff hours" icon={<TrendingUp className="h-4 w-4" />} />
        <Stat label="Today" value={String(todays.length)} sub={`${todays.filter((b) => b.status === 'completed').length} done · ${todays.filter((b) => isLive(b)).length} still to come`} icon={<CalendarDays className="h-4 w-4" />} tone="mint" />
        <Stat label="No-show rate" value={`${stats.noShowRate}%`} sub="last 30 days" icon={<UserX className="h-4 w-4" />} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 animate-slide-up">
          <CardHeader>
            <div>
              <CardTitle>Today&apos;s schedule</CardTitle>
              <p className="mt-0.5 text-[12px] text-muted">{dayLabel(new Date(), tz, { weekday: 'long', month: 'short', day: 'numeric' })} · {business?.timezone}</p>
            </div>
            <Link href="/bookings/" className="flex items-center gap-1 text-[12px] font-semibold text-primary-ink hover:underline">All bookings <ArrowRight className="h-3.5 w-3.5" /></Link>
          </CardHeader>
          <CardContent>
            {todays.length === 0 ? (
              <div className="rounded-card border border-dashed border-line px-4 py-10 text-center">
                <p className="text-[13px] font-semibold text-charcoal">Nothing booked today</p>
                <p className="mt-1 text-[12px] text-muted">A quiet chair is a good time to send the booking link to a regular.</p>
                <Button size="sm" variant="secondary" className="mt-3" onClick={() => setCreating(true)}><Plus className="h-3.5 w-3.5" /> Add a booking</Button>
              </div>
            ) : (
              <ul className="-mx-1 divide-y divide-line">
                {todays.map((b) => {
                  const svc = d.serviceById[b.service_id];
                  const staff = d.staffById[b.staff_id];
                  const cust = d.customerById[b.customer_id];
                  return (
                    <li key={b.id}>
                      <button onClick={() => setSelected(b)} className="flex w-full items-center gap-3 rounded-lg px-1 py-3 text-left transition-colors hover:bg-canvas/70">
                        <div className="w-[62px] shrink-0">
                          <p className="num text-[13px] font-semibold text-charcoal">{timeLabel(b.starts_at, tz)}</p>
                          <p className="text-[10.5px] text-subtle">{d.durationOf(b)} min</p>
                        </div>
                        <Avatar name={staff?.name} color={staff?.color} size={30} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-semibold text-charcoal">{cust?.name ?? 'Guest'}</p>
                          <p className="truncate text-[11.5px] text-muted">{svc?.name ?? 'Service'} · {staff?.name}</p>
                        </div>
                        <div className="hidden text-right sm:block">
                          <p className="num text-[12.5px] font-semibold text-charcoal">{money2(b.price, currency)}</p>
                          <p className="text-[10.5px] text-subtle">{b.source === 'public' ? 'online' : 'in studio'}</p>
                        </div>
                        <BookingStatusBadge status={b.status} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="animate-slide-up">
            <CardHeader><CardTitle>Next 7 days</CardTitle><Badge tone="primary">{next7.reduce((a, x) => a + x.value, 0)} booked</Badge></CardHeader>
            <CardContent className="pt-0"><BookingsBar data={next7} /></CardContent>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader><CardTitle>Needs a decision</CardTitle></CardHeader>
            <CardContent className="space-y-2 pt-0">
              {stats.pending.length === 0 && stats.unpaidDeposits.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-[12px] text-muted">Nothing waiting. Every booking is confirmed and every deposit is in.</p>
              ) : null}
              {stats.pending.slice(0, 3).map((b) => {
                const cust = d.customerById[b.customer_id];
                return (
                  <button key={b.id} onClick={() => setSelected(b)} className="flex w-full items-center gap-2 rounded-lg border border-line px-3 py-2 text-left hover:bg-canvas">
                    <Clock className="h-3.5 w-3.5 text-[#8A5B12]" />
                    <span className="min-w-0 flex-1 truncate text-[12px] text-charcoal">{cust?.name} · {dayLabel(b.starts_at, tz)} {timeLabel(b.starts_at, tz)}</span>
                    <Badge tone="amber">pending</Badge>
                  </button>
                );
              })}
              {stats.unpaidDeposits.length > 0 ? (
                <div className="flex items-center gap-2 rounded-lg border border-line px-3 py-2">
                  <Wallet className="h-3.5 w-3.5 text-[#A33A25]" />
                  <span className="flex-1 text-[12px] text-charcoal">{stats.unpaidDeposits.length} deposit{stats.unpaidDeposits.length > 1 ? 's' : ''} still due</span>
                  <Link href="/reports/" className="text-[11.5px] font-semibold text-primary-ink hover:underline">See</Link>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="animate-slide-up">
          <CardHeader><CardTitle>Coming up</CardTitle><Link href="/calendar/" className="text-[12px] font-semibold text-primary-ink hover:underline">Calendar</Link></CardHeader>
          <CardContent className="pt-0">
            {upcoming.length === 0 ? <p className="text-[12px] text-muted">No upcoming bookings yet.</p> : (
              <ul className="divide-y divide-line">
                {upcoming.map((b) => (
                  <li key={b.id}>
                    <button onClick={() => setSelected(b)} className="flex w-full items-center gap-3 py-2.5 text-left hover:opacity-80">
                      <span className="w-[74px] shrink-0 text-[11.5px] text-muted">{dayLabel(b.starts_at, tz)}</span>
                      <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-charcoal">{d.customerById[b.customer_id]?.name} · {d.serviceById[b.service_id]?.name}</span>
                      <span className="num text-[11.5px] text-subtle">{timeLabel(b.starts_at, tz)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="animate-slide-up">
          <CardHeader><CardTitle>Recent activity</CardTitle></CardHeader>
          <CardContent className="pt-0">
            {db.activity.length === 0 ? <p className="text-[12px] text-muted">Nothing logged yet.</p> : (
              <ul className="space-y-3">
                {db.activity.slice(0, 6).map((a) => (
                  <li key={a.id} className="flex gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                    <div>
                      <p className="text-[12.5px] leading-snug text-charcoal">{a.body}</p>
                      <p className="text-[11px] text-subtle">{a.actor ? `${a.actor} · ` : ''}{relative(a.created_at)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {db.services.length === 0 ? (
        <Card className="mt-4 border-primary/30 bg-gradient-to-br from-primary-soft/60 to-surface animate-slide-up">
          <CardContent className="flex flex-col items-start gap-3 py-6 sm:flex-row sm:items-center">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-white text-primary"><Sparkles className="h-5 w-5" /></div>
            <div className="flex-1">
              <p className="text-[13.5px] font-semibold text-charcoal">Set up your first service</p>
              <p className="text-[12px] text-muted">A service needs a length and a price before anyone can book it.</p>
            </div>
            <Button size="sm" asChild><Link href="/services/">Add a service</Link></Button>
          </CardContent>
        </Card>
      ) : null}

      <BookingDetail booking={selected} open={Boolean(selected)} onClose={() => setSelected(null)} />
      <NewBookingDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}
