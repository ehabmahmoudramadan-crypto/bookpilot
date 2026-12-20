'use client';
import { useMemo, useState } from 'react';
import { Download, TrendingUp, Wallet, Users, UserX, Clock, Repeat } from 'lucide-react';
import { useBook, useDerived } from '@/lib/data/store';
import { PageHeader } from '@/components/page-header';
import { Stat } from '@/components/stat';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { RevenueArea, StatusPie, UtilisationBars, BookingsBar } from '@/components/charts';
import { addDays, dayLabel, durationOf, todayKey, utilisationFor, rangeFor, zonedToUtc, hourLabel } from '@/lib/booking';
import { money2, pct } from '@/lib/utils';

const RANGES = [
  { id: '30', label: 'Last 30 days' },
  { id: '90', label: 'Last 90 days' },
  { id: '365', label: 'Last 12 months' },
];

export default function ReportsPage() {
  const { db, business } = useBook();
  const d = useDerived();
  const tz = business?.timezone ?? 'Africa/Cairo';
  const currency = business?.currency ?? 'USD';
  const [range, setRange] = useState('90');

  const days = Number(range);
  const fromKey = addDays(todayKey(tz), -days + 1);
  const from = rangeFor(fromKey, tz).from;
  const to = rangeFor(addDays(todayKey(tz), 1), tz).from;

  const rows = useMemo(() => db.bookings.filter((b) => {
    const t = new Date(b.starts_at);
    return t >= from && t < to;
  }), [db.bookings, from, to]);

  const completed = rows.filter((b) => b.status === 'completed');
  const cancelled = rows.filter((b) => b.status === 'cancelled');
  const noShows = rows.filter((b) => b.status === 'no_show');
  const revenue = completed.reduce((a, b) => a + Number(b.price), 0);
  const avgTicket = completed.length ? revenue / completed.length : 0;
  const utilisation = utilisationFor({ from, to, tz, staffIds: db.staff.filter((s) => s.active).map((s) => s.id), availability: db.availability, bookings: db.bookings });
  const depositsDue = db.payments.filter((p) => p.status === 'due').reduce((a, p) => a + Number(p.amount), 0);

  const monthly = useMemo(() => {
    const out: { label: string; revenue: number; bookings: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date();
      dt.setMonth(dt.getMonth() - i, 1);
      const key = dayLabel(dt, tz, { year: 'numeric', month: '2-digit' });
      const [mm, yyyy] = key.split('/');
      const prefix = `${yyyy}-${mm}`;
      const inMonth = db.bookings.filter((b) => b.starts_at.slice(0, 7) === prefix);
      out.push({
        label: dayLabel(dt, tz, { month: 'short' }),
        revenue: Math.round(inMonth.filter((b) => b.status === 'completed').reduce((a, b) => a + Number(b.price), 0)),
        bookings: inMonth.length,
      });
    }
    return out;
  }, [db.bookings, tz]);

  const statusPie = [
    { label: 'Completed', value: completed.length, color: '#3E9C6B' },
    { label: 'Confirmed', value: rows.filter((b) => b.status === 'confirmed').length, color: '#7657E8' },
    { label: 'Pending', value: rows.filter((b) => b.status === 'pending').length, color: '#E0A24A' },
    { label: 'Cancelled', value: cancelled.length, color: '#B7B3AA' },
    { label: 'No-show', value: noShows.length, color: '#C0503A' },
  ];

  const byStaff = db.staff.filter((s) => s.active).map((s) => {
    const own = rows.filter((b) => b.staff_id === s.id);
    const done = own.filter((b) => b.status === 'completed');
    return {
      label: s.name.split(' ')[0],
      value: utilisationFor({ from, to, tz, staffIds: [s.id], availability: db.availability, bookings: db.bookings }),
      color: s.color,
      revenue: done.reduce((a, b) => a + Number(b.price), 0),
      bookings: own.length,
      name: s.name,
    };
  }).sort((a, b) => b.revenue - a.revenue);

  const byService = db.services.map((s) => {
    const own = rows.filter((b) => b.service_id === s.id);
    const done = own.filter((b) => b.status === 'completed');
    const rev = done.reduce((a, b) => a + Number(b.price), 0);
    return { ...s, bookings: own.length, completed: done.length, revenue: rev, share: revenue ? (rev / revenue) * 100 : 0 };
  }).sort((a, b) => b.revenue - a.revenue);

  const peak = useMemo(() => {
    const buckets = Array.from({ length: 13 }).map((_, i) => ({ label: hourLabel(i + 8), value: 0 }));
    rows.forEach((b) => {
      const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hour12: false }).format(new Date(b.starts_at)));
      const idx = h - 8;
      if (idx >= 0 && idx < buckets.length) buckets[idx].value += 1;
    });
    return buckets;
  }, [rows, tz]);

  const repeatRate = useMemo(() => {
    const counts = new Map<string, number>();
    db.bookings.filter((b) => b.status === 'completed').forEach((b) => counts.set(b.customer_id, (counts.get(b.customer_id) ?? 0) + 1));
    const total = counts.size;
    const repeat = Array.from(counts.values()).filter((n) => n > 1).length;
    return total ? Math.round((repeat / total) * 100) : 0;
  }, [db.bookings]);

  const exportCsv = () => {
    const head = ['month', 'revenue', 'bookings'];
    const lines = monthly.map((m) => [m.label, m.revenue, m.bookings].join(','));
    const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'bookpilot-revenue.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader
        eyebrow="Analytics"
        title="How the studio is doing"
        description="Utilisation, revenue and no-shows over the period you choose. Numbers come from the same rows the calendar uses."
        actions={
          <>
            <div className="flex items-center rounded-btn border border-line bg-surface p-0.5">
              {RANGES.map((r) => (
                <button key={r.id} onClick={() => setRange(r.id)} className={`h-8 rounded-[9px] px-2.5 text-[12px] font-semibold transition-colors ${range === r.id ? 'bg-charcoal text-white' : 'text-muted hover:text-charcoal'}`}>{r.label}</button>
              ))}
            </div>
            <Button variant="outline" onClick={exportCsv}><Download className="h-4 w-4" /> Export</Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Revenue" value={money2(revenue, currency)} sub={`${completed.length} completed bookings`} icon={<Wallet className="h-4 w-4" />} tone="primary" />
        <Stat label="Utilisation" value={`${utilisation}%`} sub="of staff hours booked" icon={<TrendingUp className="h-4 w-4" />} />
        <Stat label="Average ticket" value={money2(avgTicket, currency)} sub={`${pct(rows.length ? (completed.length / rows.length) * 100 : 0)} completion`} icon={<Clock className="h-4 w-4" />} tone="mint" />
        <Stat label="No-show rate" value={`${pct(rows.length ? (noShows.length / rows.length) * 100 : 0)}`} sub={`${noShows.length} of ${rows.length} bookings`} icon={<UserX className="h-4 w-4" />} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 animate-slide-up">
          <CardHeader><CardTitle>Revenue by month</CardTitle><Badge tone="outline">last 6 months</Badge></CardHeader>
          <CardContent className="pt-0"><RevenueArea data={monthly} currency={currency} /></CardContent>
        </Card>
        <Card className="animate-slide-up">
          <CardHeader><CardTitle>Booking outcomes</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <StatusPie data={statusPie} />
            <div className="mt-2 space-y-1.5">
              {statusPie.map((s) => (
                <div key={s.label} className="flex items-center gap-2 text-[11.5px]">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
                  <span className="flex-1 text-muted">{s.label}</span>
                  <span className="num font-semibold text-charcoal">{s.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="animate-slide-up">
          <CardHeader><CardTitle>Utilisation by staff</CardTitle><Badge tone="outline">{days} days</Badge></CardHeader>
          <CardContent className="pt-0">
            <UtilisationBars data={byStaff} />
            <div className="mt-2 grid grid-cols-2 gap-2">
              {byStaff.map((s) => (
                <div key={s.name} className="rounded-lg border border-line px-2.5 py-2">
                  <p className="truncate text-[11.5px] font-medium text-charcoal">{s.name}</p>
                  <p className="text-[11px] text-subtle">{s.bookings} bookings · {money2(s.revenue, currency)}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card className="animate-slide-up">
          <CardHeader><CardTitle>Busiest hours</CardTitle><Badge tone="outline">bookings</Badge></CardHeader>
          <CardContent className="pt-0"><BookingsBar data={peak} /></CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 animate-slide-up">
          <CardHeader><CardTitle>Service performance</CardTitle></CardHeader>
          <CardContent className="px-0 pb-2">
            <Table>
              <THead><TR className="hover:bg-transparent"><TH>Service</TH><TH>Booked</TH><TH>Completed</TH><TH>Revenue</TH><TH>Share</TH></TR></THead>
              <TBody>
                {byService.map((s) => (
                  <TR key={s.id}>
                    <TD className="text-[12.5px] font-medium">{s.name}</TD>
                    <TD className="num text-[12.5px]">{s.bookings}</TD>
                    <TD className="num text-[12.5px]">{s.completed}</TD>
                    <TD className="num text-[12.5px]">{money2(s.revenue, currency)}</TD>
                    <TD>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#EFEDE7]">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, s.share)}%` }} />
                        </div>
                        <span className="num text-[11px] text-subtle">{Math.round(s.share)}%</span>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="animate-slide-up">
            <CardHeader><CardTitle>Deposits</CardTitle><Badge tone={depositsDue > 0 ? 'amber' : 'mint'}>{depositsDue > 0 ? 'collect' : 'clear'}</Badge></CardHeader>
            <CardContent className="pt-0">
              <p className="num text-[22px] font-semibold text-charcoal">{money2(depositsDue, currency)}</p>
              <p className="text-[11.5px] text-muted">outstanding across {db.payments.filter((p) => p.status === 'due').length} bookings</p>
              <div className="mt-3 space-y-1.5">
                {db.payments.filter((p) => p.status === 'due').slice(0, 4).map((p) => {
                  const b = db.bookings.find((x) => x.id === p.booking_id);
                  const c = b ? d.customerById[b.customer_id] : null;
                  return (
                    <div key={p.id} className="flex items-center justify-between rounded-lg border border-line px-2.5 py-1.5">
                      <span className="truncate text-[11.5px] text-charcoal">{c?.name ?? 'Booking'}</span>
                      <span className="num text-[11.5px] font-semibold text-[#A33A25]">{money2(p.amount, currency)}</span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader><CardTitle>Loyalty</CardTitle></CardHeader>
            <CardContent className="pt-0 space-y-2">
              <div className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-[12px] text-muted"><Repeat className="h-3.5 w-3.5" /> Repeat customers</span><span className="num text-[13px] font-semibold text-charcoal">{repeatRate}%</span></div>
              <div className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-[12px] text-muted"><Users className="h-3.5 w-3.5" /> Customers</span><span className="num text-[13px] font-semibold text-charcoal">{db.customers.length}</span></div>
              <div className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-[12px] text-muted"><Clock className="h-3.5 w-3.5" /> Avg booking</span><span className="num text-[13px] font-semibold text-charcoal">{rows.length ? Math.round(rows.reduce((a, b) => a + durationOf(b), 0) / rows.length) : 0} min</span></div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
