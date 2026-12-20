'use client';
import { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Download, Mail, Phone, Search, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useBook, useDerived } from '@/lib/data/store';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, Textarea } from '@/components/ui/input';
import { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { BookingStatusBadge } from '@/components/status';
import { NewBookingDialog } from '@/components/booking-dialog';
import { dayLabel, timeLabel, todayKey } from '@/lib/booking';
import { money2, relative } from '@/lib/utils';
import { useQueryParam, setQueryParam } from '@/lib/use-query';
import type { Customer } from '@/lib/types';

export default function CustomersPage() {
  const { db, business, insert, update, logActivity } = useBook();
  const d = useDerived();
  const tz = business?.timezone ?? 'Africa/Cairo';
  const currency = business?.currency ?? 'USD';

  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const [selected, setSelected] = useState<Customer | null>(null);
  const [creating, setCreating] = useState(false);
  const [booking, setBooking] = useState(false);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const deepId = useQueryParam('c');

  useEffect(() => {
    if (deepId) {
      const c = db.customers.find((x) => x.id === deepId);
      if (c) { setSelected(c); setNotes(c.notes ?? ''); }
    }
  }, [deepId, db.customers]);

  const tags = useMemo(() => Array.from(new Set(db.customers.flatMap((c) => c.tags ?? []))).sort(), [db.customers]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return db.customers
      .filter((c) => {
        if (tag && !(c.tags ?? []).includes(tag)) return false;
        if (!term) return true;
        return `${c.name} ${c.email ?? ''} ${c.phone ?? ''}`.toLowerCase().includes(term);
      })
      .map((c) => ({ c, stats: d.customerStats(c.id) }))
      .sort((a, b) => (b.stats.last ?? '').localeCompare(a.stats.last ?? ''));
  }, [db.customers, q, tag, d]);

  const exportCsv = () => {
    const head = ['name', 'email', 'phone', 'tags', 'bookings', 'completed', 'no_shows', 'spent', 'last_visit', 'next_visit'];
    const lines = rows.map(({ c, stats }) => [c.name, c.email ?? '', c.phone ?? '', (c.tags ?? []).join(' '), stats.total, stats.completed, stats.noShows, stats.spent,
      stats.last ? dayLabel(stats.last, tz, { year: 'numeric', month: '2-digit', day: '2-digit' }) : '',
      stats.next ? dayLabel(stats.next, tz, { year: 'numeric', month: '2-digit', day: '2-digit' }) : '']
      .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','));
    const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `bookpilot-customers-${todayKey(tz)}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const saveNotes = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const ok = await update('customers', selected.id, { notes: notes.trim() || null });
      if (ok) toast.success('Notes saved');
    } finally { setBusy(false); }
  };

  const history = selected ? db.bookings.filter((b) => b.customer_id === selected.id).sort((a, b) => b.starts_at.localeCompare(a.starts_at)) : [];

  return (
    <>
      <PageHeader
        eyebrow="Customers"
        title="Customer records"
        description={`${db.customers.length} people in the book. Every booking keeps its history, spend and notes here.`}
        actions={
          <>
            <Button variant="outline" onClick={exportCsv}><Download className="h-4 w-4" /> Export</Button>
            <Button onClick={() => setCreating(true)}><UserPlus className="h-4 w-4" /> New customer</Button>
          </>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[260px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
          <Input className="pl-9" placeholder="Search by name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search customers" />
        </div>
        <button onClick={() => setTag('')} className={`rounded-full border px-3 py-1 text-[11.5px] font-semibold ${!tag ? 'border-charcoal bg-charcoal text-white' : 'border-line bg-surface text-muted'}`}>All tags</button>
        {tags.map((t) => (
          <button key={t} onClick={() => setTag(t)} className={`rounded-full border px-3 py-1 text-[11.5px] font-semibold capitalize ${tag === t ? 'border-charcoal bg-charcoal text-white' : 'border-line bg-surface text-muted'}`}>{t}</button>
        ))}
      </div>

      <div className="rounded-card border border-line bg-surface shadow-card">
        <Table>
          <THead><TR className="hover:bg-transparent"><TH>Customer</TH><TH>Contact</TH><TH>Tags</TH><TH>Visits</TH><TH>Spent</TH><TH>Last visit</TH><TH>Next</TH></TR></THead>
          <TBody>
            {rows.length === 0 ? <TR className="hover:bg-transparent"><TD colSpan={7} className="py-10 text-center text-muted">No customers match this search.</TD></TR> : rows.map(({ c, stats }) => (
              <TR key={c.id} className="cursor-pointer" onClick={() => { setSelected(c); setNotes(c.notes ?? ''); setQueryParam('c', c.id); }}>
                <TD>
                  <div className="flex items-center gap-2.5">
                    <Avatar name={c.name} color="#7657E8" size={30} />
                    <div><p className="text-[12.5px] font-semibold text-charcoal">{c.name}</p><p className="text-[11px] text-subtle">joined {relative(c.created_at)}</p></div>
                  </div>
                </TD>
                <TD><p className="text-[12px] text-charcoal">{c.email ?? '—'}</p><p className="text-[11px] text-subtle">{c.phone ?? ''}</p></TD>
                <TD>
                  <div className="flex flex-wrap gap-1">
                    {(c.tags ?? []).slice(0, 2).map((t) => <Badge key={t} tone="outline">{t}</Badge>)}
                    {stats.noShows > 0 ? <Badge tone="rose">{stats.noShows} no-show</Badge> : null}
                  </div>
                </TD>
                <TD className="num text-[12.5px]">{stats.completed}</TD>
                <TD className="num text-[12.5px]">{money2(stats.spent, currency)}</TD>
                <TD className="text-[12px] text-muted">{stats.last ? relative(stats.last) : 'never'}</TD>
                <TD className="text-[12px] text-muted">{stats.next ? dayLabel(stats.next, tz) : '—'}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </div>

      <Sheet open={Boolean(selected)} onOpenChange={(o) => { if (!o) { setSelected(null); setQueryParam('c', null); } }}>
        <SheetContent>
          {selected ? (
            <>
              <SheetHeader>
                <div className="flex items-center gap-3">
                  <Avatar name={selected.name} color="#7657E8" size={40} />
                  <div>
                    <SheetTitle>{selected.name}</SheetTitle>
                    <p className="text-[12px] text-muted">Customer since {dayLabel(selected.created_at, tz, { month: 'long', year: 'numeric' })}</p>
                  </div>
                </div>
              </SheetHeader>
              <SheetBody className="space-y-5">
                <div className="grid grid-cols-3 gap-2 rounded-lg bg-canvas/70 p-3 text-center">
                  <div><p className="text-[10px] uppercase tracking-wide text-subtle">Visits</p><p className="num text-[15px] font-semibold">{d.customerStats(selected.id).completed}</p></div>
                  <div><p className="text-[10px] uppercase tracking-wide text-subtle">Spent</p><p className="num text-[15px] font-semibold">{money2(d.customerStats(selected.id).spent, currency)}</p></div>
                  <div><p className="text-[10px] uppercase tracking-wide text-subtle">No-shows</p><p className="num text-[15px] font-semibold">{d.customerStats(selected.id).noShows}</p></div>
                </div>

                <div className="space-y-1.5 text-[12.5px]">
                  {selected.email ? <p className="flex items-center gap-2 text-charcoal"><Mail className="h-3.5 w-3.5 text-subtle" /> {selected.email}</p> : null}
                  {selected.phone ? <p className="flex items-center gap-2 text-charcoal"><Phone className="h-3.5 w-3.5 text-subtle" /> {selected.phone}</p> : null}
                  {(selected.tags ?? []).length ? <div className="flex flex-wrap gap-1 pt-1">{selected.tags.map((t) => <Badge key={t} tone="outline">{t}</Badge>)}</div> : null}
                </div>

                <div>
                  <p className="eyebrow mb-1.5">Notes</p>
                  <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Allergies, preferences, anything the team should know" aria-label="Customer notes" />
                  <Button size="sm" className="mt-2" onClick={saveNotes} disabled={busy}>Save notes</Button>
                </div>

                <div>
                  <p className="eyebrow mb-2">Booking history</p>
                  {history.length === 0 ? <p className="text-[12px] text-muted">No bookings yet.</p> : (
                    <ul className="space-y-1.5">
                      {history.slice(0, 12).map((b) => (
                        <li key={b.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                          <div>
                            <p className="text-[12.5px] font-medium text-charcoal">{d.serviceById[b.service_id]?.name ?? 'Service'}</p>
                            <p className="text-[11px] text-subtle">{dayLabel(b.starts_at, tz)} · {timeLabel(b.starts_at, tz)} · {d.staffById[b.staff_id]?.name}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="num text-[12px] text-charcoal">{money2(b.price, currency)}</span>
                            <BookingStatusBadge status={b.status} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </SheetBody>
              <SheetFooter>
                <Button size="sm" variant="outline" onClick={() => setBooking(true)}><CalendarPlus className="h-4 w-4" /> Book again</Button>
              </SheetFooter>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      {selected ? <NewBookingDialog open={booking} onOpenChange={setBooking} defaults={{ customerId: selected.id }} /> : null}

      <NewCustomerDialog open={creating} onOpenChange={setCreating} onCreate={async (values) => {
        const created = await insert('customers', values);
        if (!created) return false;
        logActivity('customer', `New customer added: ${values.name}`);
        toast.success('Customer added');
        return true;
      }} />
    </>
  );
}

function NewCustomerDialog({ open, onOpenChange, onCreate }: { open: boolean; onOpenChange: (o: boolean) => void; onCreate: (v: Record<string, any>) => Promise<boolean> }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [tags, setTags] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>New customer</DialogTitle>
        <DialogDescription>Only a name is required. Email or phone lets you find them later.</DialogDescription>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} aria-label="Customer name" /></Field>
          <Field label="Tags" hint="Comma separated"><Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="regular, colour" aria-label="Customer tags" /></Field>
          <Field label="Email"><Input value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Customer email" /></Field>
          <Field label="Phone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} aria-label="Customer phone" /></Field>
          <Field label="Notes" className="sm:col-span-2"><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="Customer notes" /></Field>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={busy} onClick={async () => {
            if (!name.trim()) { toast.error('A name is required'); return; }
            setBusy(true);
            try {
              const ok = await onCreate({
                name: name.trim(), email: email.trim() || null, phone: phone.trim() || null,
                notes: notes.trim() || null, tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
              });
              if (ok) { onOpenChange(false); setName(''); setEmail(''); setPhone(''); setTags(''); setNotes(''); }
            } finally { setBusy(false); }
          }}>Add customer</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
