'use client';
import { useMemo, useState } from 'react';
import { CreditCard, Download, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useBook, useDerived } from '@/lib/data/store';
import { PageHeader } from '@/components/page-header';
import { Stat } from '@/components/stat';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { PaymentStatusBadge } from '@/components/status';
import { addDays, dayLabel, todayKey } from '@/lib/booking';
import { money2 } from '@/lib/utils';
import { cn } from '@/lib/utils';

const KINDS = ['all', 'deposit', 'balance', 'no_show_fee', 'refund'] as const;
const STATUSES = ['all', 'due', 'paid', 'refunded'] as const;

export default function PaymentsPage() {
  const { db, business, update, logActivity } = useBook();
  const d = useDerived();
  const tz = business?.timezone ?? 'Africa/Cairo';
  const currency = business?.currency ?? 'USD';

  const [q, setQ] = useState('');
  const [kind, setKind] = useState<(typeof KINDS)[number]>('all');
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('all');
  const [from, setFrom] = useState(addDays(todayKey(tz), -60));
  const [to, setTo] = useState(addDays(todayKey(tz), 60));
  const [busy, setBusy] = useState<string | null>(null);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return db.payments
      .filter((p) => {
        if (kind !== 'all' && p.kind !== kind) return false;
        if (status !== 'all' && p.status !== status) return false;
        const key = p.created_at.slice(0, 10);
        if (from && key < from) return false;
        if (to && key > to) return false;
        if (!term) return true;
        const booking = db.bookings.find((b) => b.id === p.booking_id);
        const customer = booking ? d.customerById[booking.customer_id] : null;
        return `${customer?.name ?? ''} ${booking?.reference ?? ''} ${p.kind} ${p.method}`.toLowerCase().includes(term);
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [db.payments, db.bookings, q, kind, status, from, to, d.customerById]);

  const collected = rows.filter((p) => p.status === 'paid' && p.kind !== 'refund').reduce((a, p) => a + Number(p.amount), 0);
  const refunded = rows.filter((p) => p.status === 'refunded' || p.kind === 'refund').reduce((a, p) => a + Number(p.amount), 0);
  const outstanding = rows.filter((p) => p.status === 'due').reduce((a, p) => a + Number(p.amount), 0);

  const markPaid = async (id: string, label: string) => {
    setBusy(id);
    try {
      const ok = await update('payments', id, { status: 'paid' });
      if (ok) {
        toast.success(`${label} marked paid`);
        logActivity('payment', `${label} marked paid`);
      }
    } finally { setBusy(null); }
  };

  const exportCsv = () => {
    const head = ['date', 'booking', 'customer', 'kind', 'method', 'amount', 'status'];
    const lines = rows.map((p) => {
      const booking = db.bookings.find((b) => b.id === p.booking_id);
      return [dayLabel(p.created_at, tz, { year: 'numeric', month: '2-digit', day: '2-digit' }), booking?.reference ?? '',
        booking ? d.customerById[booking.customer_id]?.name ?? '' : '', p.kind, p.method, p.amount, p.status]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',');
    });
    const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `bookpilot-payments-${todayKey(tz)}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader
        eyebrow="Business"
        title="Payments"
        description="Deposits, balances, no-show fees and refunds, as recorded against each appointment."
        actions={<Button variant="outline" onClick={exportCsv}><Download className="h-4 w-4" /> Export CSV</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Collected" value={money2(collected, currency)} sub={`${rows.filter((p) => p.status === 'paid').length} payments`} icon={<CreditCard className="h-4 w-4" />} tone="primary" />
        <Stat label="Outstanding" value={money2(outstanding, currency)} sub={`${rows.filter((p) => p.status === 'due').length} still due`} />
        <Stat label="Refunded" value={money2(refunded, currency)} sub="deposits returned" tone="mint" />
      </div>

      <div className="mt-4 mb-3 flex flex-wrap items-center gap-1.5">
        {STATUSES.map((s) => (
          <button key={s} onClick={() => setStatus(s)}
            className={cn('rounded-full border px-3 py-1 text-[11.5px] font-semibold capitalize transition-colors', status === s ? 'border-charcoal bg-charcoal text-white' : 'border-line bg-surface text-muted hover:text-charcoal')}>
            {s}
          </button>
        ))}
        <span className="mx-1 h-4 w-px bg-line" />
        {KINDS.map((k) => (
          <button key={k} onClick={() => setKind(k)}
            className={cn('rounded-full border px-3 py-1 text-[11.5px] font-semibold capitalize transition-colors', kind === k ? 'border-primary bg-primary-soft text-primary-ink' : 'border-line bg-surface text-muted hover:text-charcoal')}>
            {k.replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className="mb-3 grid gap-2 rounded-card border border-line bg-surface p-3 shadow-card sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
          <Input className="pl-9" placeholder="Search customer, reference or method" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search payments" />
        </div>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Payments from" className="h-[44px] w-full rounded-btn border border-line bg-surface px-2 text-[12px] text-charcoal" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Payments to" className="h-[44px] w-full rounded-btn border border-line bg-surface px-2 text-[12px] text-charcoal" />
      </div>

      <div className="rounded-card border border-line bg-surface shadow-card">
        <Table>
          <THead><TR className="hover:bg-transparent"><TH>Date</TH><TH>Appointment</TH><TH>Customer</TH><TH>Kind</TH><TH>Method</TH><TH>Amount</TH><TH>Status</TH><TH /></TR></THead>
          <TBody>
            {rows.length === 0 ? (
              <TR className="hover:bg-transparent"><TD colSpan={8} className="py-10 text-center text-muted">No payments match these filters.</TD></TR>
            ) : rows.slice(0, 60).map((p) => {
              const booking = db.bookings.find((b) => b.id === p.booking_id);
              const customer = booking ? d.customerById[booking.customer_id] : null;
              return (
                <TR key={p.id}>
                  <TD className="text-[12.5px] text-muted">{dayLabel(p.created_at, tz)}</TD>
                  <TD className="text-[12.5px]">{booking?.reference ?? '—'}</TD>
                  <TD className="text-[12.5px] font-medium">{customer?.name ?? '—'}</TD>
                  <TD><Badge tone="outline">{p.kind.replace('_', ' ')}</Badge></TD>
                  <TD className="text-[12.5px] capitalize text-muted">{p.method}</TD>
                  <TD className="num text-[12.5px] font-semibold">{money2(p.amount, currency)}</TD>
                  <TD><PaymentStatusBadge status={p.status} /></TD>
                  <TD>
                    {p.status === 'due' ? (
                      <Button size="sm" variant="secondary" disabled={busy === p.id} onClick={() => markPaid(p.id, `${p.kind.replace('_', ' ')} for ${customer?.name ?? 'appointment'}`)}>Mark paid</Button>
                    ) : null}
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
        <div className="border-t border-line px-4 py-3 text-[11.5px] text-subtle">
          Showing {Math.min(rows.length, 60)} of {rows.length} payments
        </div>
      </div>
    </>
  );
}
