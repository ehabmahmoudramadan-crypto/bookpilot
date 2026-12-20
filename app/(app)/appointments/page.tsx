'use client';
import { useEffect, useMemo, useState } from 'react';
import { Download, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { useBook, useDerived } from '@/lib/data/store';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { BookingStatusBadge } from '@/components/status';
import { BookingDetail, NewBookingDialog } from '@/components/booking-dialog';
import { dayLabel, timeLabel, todayKey, addDays } from '@/lib/booking';
import { cn, money2 } from '@/lib/utils';
import { useQueryParam, setQueryParam } from '@/lib/use-query';
import type { Booking } from '@/lib/types';

const STATUSES = ['all', 'pending', 'confirmed', 'completed', 'cancelled', 'no_show'] as const;

export default function BookingsPage() {
  const { db, business } = useBook();
  const d = useDerived();
  const tz = business?.timezone ?? 'Africa/Cairo';
  const currency = business?.currency ?? 'USD';

  const [q, setQ] = useState('');
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('all');
  const [staffId, setStaffId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [from, setFrom] = useState(addDays(todayKey(tz), -30));
  const [to, setTo] = useState(addDays(todayKey(tz), 30));
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [creating, setCreating] = useState(false);
  const deepId = useQueryParam('b');
  const newFlag = useQueryParam('new');

  useEffect(() => {
    if (deepId) {
      const b = db.bookings.find((x) => x.id === deepId);
      if (b) setSelected(b);
    }
  }, [deepId, db.bookings]);

  useEffect(() => { if (newFlag === '1') setCreating(true); }, [newFlag]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return db.bookings
      .filter((b) => {
        if (status !== 'all' && b.status !== status) return false;
        if (staffId && b.staff_id !== staffId) return false;
        if (serviceId && b.service_id !== serviceId) return false;
        const key = b.starts_at.slice(0, 10);
        if (from && key < from) return false;
        if (to && key > to) return false;
        if (!term) return true;
        const cust = d.customerById[b.customer_id];
        const svc = d.serviceById[b.service_id];
        return `${b.reference} ${cust?.name ?? ''} ${cust?.email ?? ''} ${cust?.phone ?? ''} ${svc?.name ?? ''}`.toLowerCase().includes(term);
      })
      .sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  }, [db.bookings, q, status, staffId, serviceId, from, to, d.customerById, d.serviceById]);

  const perPage = 20;
  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  const shown = rows.slice(page * perPage, page * perPage + perPage);

  const exportCsv = () => {
    const head = ['reference', 'date', 'time', 'customer', 'email', 'phone', 'service', 'staff', 'status', 'price', 'deposit', 'source'];
    const lines = rows.map((b) => {
      const c = d.customerById[b.customer_id];
      return [b.reference, dayLabel(b.starts_at, tz, { year: 'numeric', month: '2-digit', day: '2-digit' }), timeLabel(b.starts_at, tz),
        c?.name ?? '', c?.email ?? '', c?.phone ?? '', d.serviceById[b.service_id]?.name ?? '', d.staffById[b.staff_id]?.name ?? '',
        b.status, b.price, b.deposit_amount, b.source].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',');
    });
    const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `bookpilot-bookings-${todayKey(tz)}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: db.bookings.length };
    STATUSES.slice(1).forEach((s) => { map[s] = db.bookings.filter((b) => b.status === s).length; });
    return map;
  }, [db.bookings]);

  return (
    <>
      <PageHeader
        eyebrow="Appointments"
        title="All appointments"
        description={`${rows.length} appointments match the current filters. Click a row to reschedule, complete, cancel or charge a no-show.`}
        actions={
          <>
            <Button variant="outline" onClick={exportCsv}><Download className="h-4 w-4" /> Export CSV</Button>
            <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New booking</Button>
          </>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => { setStatus(s); setPage(0); }}
            className={cn('rounded-full border px-3 py-1 text-[11.5px] font-semibold capitalize transition-colors',
              status === s ? 'border-charcoal bg-charcoal text-white' : 'border-line bg-surface text-muted hover:text-charcoal')}
          >
            {s.replace('_', ' ')} <span className="opacity-60">{counts[s] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="mb-3 grid gap-2 rounded-card border border-line bg-surface p-3 shadow-card sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
          <Input className="pl-9" placeholder="Search reference, customer, phone, service" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} aria-label="Search bookings" />
        </div>
        <Select value={staffId} onChange={(e) => { setStaffId(e.target.value); setPage(0); }} aria-label="Filter by staff">
          <option value="">All staff</option>
          {db.staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <Select value={serviceId} onChange={(e) => { setServiceId(e.target.value); setPage(0); }} aria-label="Filter by service">
          <option value="">All services</option>
          {db.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <div className="flex items-center gap-1.5">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" className="h-[44px] w-full rounded-btn border border-line bg-surface px-2 text-[12px] text-charcoal" />
          <span className="text-subtle">→</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" className="h-[44px] w-full rounded-btn border border-line bg-surface px-2 text-[12px] text-charcoal" />
        </div>
      </div>

      <div className="rounded-card border border-line bg-surface shadow-card">
        <Table>
          <THead>
            <TR className="hover:bg-transparent">
              <TH>When</TH><TH>Customer</TH><TH>Service</TH><TH>Staff</TH><TH>Price</TH><TH>Deposit</TH><TH>Source</TH><TH>Status</TH>
            </TR>
          </THead>
          <TBody>
            {shown.length === 0 ? (
              <TR className="hover:bg-transparent"><TD className="py-10 text-center text-muted" colSpan={8}>No appointments match these filters.</TD></TR>
            ) : shown.map((b) => {
              const cust = d.customerById[b.customer_id];
              const staff = d.staffById[b.staff_id];
              return (
                <TR key={b.id} className="cursor-pointer" onClick={() => { setSelected(b); setQueryParam('b', b.id); }}>
                  <TD>
                    <p className="text-[12.5px] font-medium text-charcoal">{dayLabel(b.starts_at, tz, { month: 'short', day: 'numeric' })} · {timeLabel(b.starts_at, tz)}</p>
                    <p className="text-[11px] text-subtle">{b.reference}</p>
                  </TD>
                  <TD>
                    <p className="text-[12.5px] font-medium text-charcoal">{cust?.name ?? 'Guest'}</p>
                    <p className="text-[11px] text-subtle">{cust?.phone ?? cust?.email ?? '—'}</p>
                  </TD>
                  <TD className="text-[12.5px]">{d.serviceById[b.service_id]?.name ?? '—'}</TD>
                  <TD>
                    <span className="flex items-center gap-1.5 text-[12.5px]">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: staff?.color }} />
                      {staff?.name?.split(' ')[0] ?? '—'}
                    </span>
                  </TD>
                  <TD className="num text-[12.5px]">{money2(b.price, currency)}</TD>
                  <TD>
                    {Number(b.deposit_amount) > 0
                      ? <Badge tone={b.deposit_paid ? 'mint' : 'amber'}>{b.deposit_paid ? 'paid' : 'due'} {money2(b.deposit_amount, currency)}</Badge>
                      : <span className="text-[11.5px] text-subtle">none</span>}
                  </TD>
                  <TD><Badge tone="outline">{b.source === 'public' ? 'online' : 'staff'}</Badge></TD>
                  <TD><BookingStatusBadge status={b.status} /></TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
        <div className="flex items-center justify-between border-t border-line px-4 py-3">
          <p className="text-[11.5px] text-subtle">Showing {rows.length === 0 ? 0 : page * perPage + 1}–{Math.min(rows.length, (page + 1) * perPage)} of {rows.length}</p>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>Previous</Button>
            <span className="px-2 text-[11.5px] text-muted">{page + 1} / {pages}</span>
            <Button size="sm" variant="outline" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      </div>

      <BookingDetail booking={selected} open={Boolean(selected)} onClose={() => { setSelected(null); setQueryParam('b', null); }} />
      <NewBookingDialog open={creating} onOpenChange={(o) => { setCreating(o); if (!o) setQueryParam('new', null); }} />
    </>
  );
}
