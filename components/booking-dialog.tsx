'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { CalendarClock, Check, ChevronLeft, ChevronRight, Clock, CreditCard, Loader2, Trash2, UserX, X } from 'lucide-react';
import { useBook } from '@/lib/data/store';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { BookingStatusBadge, PaymentStatusBadge } from '@/components/status';
import { Avatar } from '@/components/ui/avatar';
import { addDays, dayKey, dayLabel, durationOf, findSlots, hourLabel, timeLabel, todayKey, WEEKDAYS_LONG } from '@/lib/booking';
import { cn, money2 } from '@/lib/utils';
import type { Booking } from '@/lib/types';

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  booking?: Booking | null;
  defaults?: { dateKey?: string; staffId?: string; serviceId?: string; customerId?: string };
  onSaved?: (b: any) => void;
}

export function NewBookingDialog({ open, onOpenChange, booking, defaults, onSaved }: DialogProps) {
  const { db, business, me, insert, update, logActivity } = useBook();
  const tz = business?.timezone ?? 'Africa/Cairo';
  const editing = Boolean(booking);

  const [customerId, setCustomerId] = useState<string>('');
  const [newCustomer, setNewCustomer] = useState(false);
  const [custName, setCustName] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [dateKeyValue, setDateKeyValue] = useState(todayKey(tz));
  const [slot, setSlot] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<'confirmed' | 'pending'>('confirmed');
  const [depositPaid, setDepositPaid] = useState(false);
  const [busy, setBusy] = useState(false);

  const activeStaff = db.staff.filter((s) => s.active);
  const activeServices = db.services.filter((s) => s.active);

  useEffect(() => {
    if (!open) return;
    if (booking) {
      setCustomerId(booking.customer_id);
      setNewCustomer(false);
      setServiceId(booking.service_id);
      setStaffId(booking.staff_id);
      setDateKeyValue(dayKey(booking.starts_at, tz));
      setSlot(booking.starts_at);
      setNotes(booking.notes ?? '');
      setStatus(booking.status === 'pending' ? 'pending' : 'confirmed');
      setDepositPaid(booking.deposit_paid);
    } else {
      setCustomerId(defaults?.customerId ?? '');
      setNewCustomer(!defaults?.customerId && db.customers.length === 0);
      setCustName(''); setCustEmail(''); setCustPhone('');
      setServiceId(defaults?.serviceId ?? activeServices[0]?.id ?? '');
      setStaffId(defaults?.staffId ?? '');
      setDateKeyValue(defaults?.dateKey ?? todayKey(tz));
      setSlot('');
      setNotes('');
      setStatus('confirmed');
      setDepositPaid(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, booking?.id]);

  const service = db.services.find((s) => s.id === serviceId);
  const eligibleStaff = useMemo(() => {
    if (!serviceId) return activeStaff;
    const ids = db.service_staff.filter((ss) => ss.service_id === serviceId).map((ss) => ss.staff_id);
    const rows = activeStaff.filter((s) => ids.includes(s.id));
    return rows.length ? rows : activeStaff;
  }, [serviceId, db.service_staff, activeStaff]);

  useEffect(() => {
    if (staffId && !eligibleStaff.some((s) => s.id === staffId)) setStaffId('');
  }, [eligibleStaff, staffId]);

  const slots = useMemo(() => {
    if (!service) return [];
    return findSlots({
      dateKey: dateKeyValue,
      tz,
      durationMin: service.duration_min + service.buffer_min,
      stepMin: business?.slot_step_min ?? 15,
      staffIds: staffId ? [staffId] : eligibleStaff.map((s) => s.id),
      availability: db.availability,
      bookings: db.bookings.filter((b) => b.id !== booking?.id),
      timeOff: db.time_off,
    });
  }, [service, dateKeyValue, staffId, eligibleStaff, db.availability, db.bookings, db.time_off, business?.slot_step_min, tz, booking?.id]);

  const grouped = useMemo(() => {
    const byTime = new Map<string, { iso: string; staffIds: string[] }>();
    slots.forEach((s) => {
      const iso = s.startsAt.toISOString();
      const row = byTime.get(iso) ?? { iso, staffIds: [] };
      row.staffIds.push(s.staffId);
      byTime.set(iso, row);
    });
    return Array.from(byTime.values()).sort((a, b) => a.iso.localeCompare(b.iso));
  }, [slots]);

  const depositAmount = useMemo(() => {
    if (!service || !business) return 0;
    if (business.deposit_pct <= 0) return 0;
    return Math.round((Number(service.price) * Number(business.deposit_pct)) / 100 * 100) / 100;
  }, [service, business]);

  const submit = async () => {
    if (!service) { toast.error('Pick a service first'); return; }
    if (!slot) { toast.error('Pick a time'); return; }
    const staffForSlot = slots.find((s) => s.startsAt.toISOString() === slot)?.staffId ?? staffId;
    if (!staffForSlot) { toast.error('Pick a staff member'); return; }
    if (newCustomer && !custName.trim()) { toast.error('Customer name is required'); return; }
    if (!newCustomer && !customerId) { toast.error('Pick a customer'); return; }
    setBusy(true);
    try {
      let cid = customerId;
      if (newCustomer) {
        const created = await insert('customers', {
          name: custName.trim(),
          email: custEmail.trim() || null,
          phone: custPhone.trim() || null,
        });
        if (!created) return;
        cid = created.id;
      }
      const start = new Date(slot);
      const end = new Date(start.getTime() + (service.duration_min + service.buffer_min) * 60000);
      const payload = {
        customer_id: cid,
        service_id: service.id,
        staff_id: staffForSlot,
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        status,
        price: service.price,
        deposit_amount: depositAmount,
        deposit_paid: depositAmount > 0 ? depositPaid : false,
        notes: notes.trim() || null,
        source: 'staff' as const,
      };
      if (editing && booking) {
        const ok = await update('bookings', booking.id, { ...payload, rescheduled_from: booking.id });
        if (!ok) return;
        logActivity('booking', `Moved ${booking.reference} to ${dayLabel(start, tz)} at ${timeLabel(start, tz)}`, booking.id);
        toast.success('Booking moved');
      } else {
        const created = await insert('bookings', payload);
        if (!created) return;
        if (depositAmount > 0) {
          await insert('payments', {
            booking_id: created.id,
            amount: depositAmount,
            kind: 'deposit',
            method: depositPaid ? 'card' : 'none',
            status: depositPaid ? 'paid' : 'due',
          });
        }
        logActivity('booking', `Booking ${created.reference} added for ${db.customers.find((c) => c.id === cid)?.name ?? custName}`, created.id);
        toast.success(`Booking ${created.reference} created`);
        onSaved?.(created);
      }
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  const dayOptions = Array.from({ length: 10 }).map((_, i) => addDays(todayKey(tz), i));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent wide className="max-h-[92vh] overflow-y-auto">
        <DialogTitle>{editing ? `Reschedule ${booking?.reference}` : 'New booking'}</DialogTitle>
        <DialogDescription>
          {editing ? 'Pick a new time. The old slot is freed as soon as you save.' : 'Add a booking to the calendar. The same rules as the public page apply: staff hours, service length and no double booking.'}
        </DialogDescription>

        <div className="mt-5 grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-[12px] font-semibold text-charcoal">Customer</label>
                <button type="button" onClick={() => setNewCustomer((v) => !v)} className="text-[11.5px] font-semibold text-primary-ink hover:underline">
                  {newCustomer ? 'Pick existing' : '+ New customer'}
                </button>
              </div>
              {newCustomer ? (
                <div className="space-y-2">
                  <Input value={custName} onChange={(e) => setCustName(e.target.value)} placeholder="Full name" aria-label="Customer name" />
                  <div className="grid grid-cols-2 gap-2">
                    <Input value={custEmail} onChange={(e) => setCustEmail(e.target.value)} placeholder="Email" aria-label="Customer email" />
                    <Input value={custPhone} onChange={(e) => setCustPhone(e.target.value)} placeholder="Phone" aria-label="Customer phone" />
                  </div>
                </div>
              ) : (
                <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)} aria-label="Customer">
                  <option value="">Select a customer…</option>
                  {[...db.customers].sort((a, b) => a.name.localeCompare(b.name)).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>
                  ))}
                </Select>
              )}
            </div>

            <div className="space-y-3">
              <Field label="Service">
                <Select value={serviceId} onChange={(e) => { setServiceId(e.target.value); setSlot(''); }} aria-label="Service">
                  <option value="">Select a service…</option>
                  {activeServices.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} · {s.duration_min} min · {money2(s.price, business?.currency)}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Staff member">
                <Select value={staffId} onChange={(e) => { setStaffId(e.target.value); setSlot(''); }} aria-label="Staff member">
                  <option value="">Any available</option>
                  {eligibleStaff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </Field>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[12px] font-semibold text-charcoal">Date &amp; time</label>
              <div className="flex items-center gap-1">
                <button type="button" className="grid h-7 w-7 place-items-center rounded-md border border-line text-muted hover:bg-canvas" onClick={() => setDateKeyValue((d) => addDays(d, -1))} aria-label="Previous day"><ChevronLeft className="h-3.5 w-3.5" /></button>
                <input type="date" value={dateKeyValue} onChange={(e) => { setDateKeyValue(e.target.value); setSlot(''); }} aria-label="Booking date" className="h-8 rounded-md border border-line bg-surface px-2 text-[12px] text-charcoal" />
                <button type="button" className="grid h-7 w-7 place-items-center rounded-md border border-line text-muted hover:bg-canvas" onClick={() => setDateKeyValue((d) => addDays(d, 1))} aria-label="Next day"><ChevronRight className="h-3.5 w-3.5" /></button>
              </div>
            </div>
            <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
              {dayOptions.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => { setDateKeyValue(d); setSlot(''); }}
                  className={cn('shrink-0 rounded-lg border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors',
                    d === dateKeyValue ? 'border-primary bg-primary-soft text-primary-ink' : 'border-line bg-surface text-muted hover:border-primary/40')}
                >
                  {dayLabel(d, tz, { weekday: 'short' })}<br /><span className="text-[10.5px]">{dayLabel(d, tz, { month: 'short', day: 'numeric' })}</span>
                </button>
              ))}
            </div>
            {!service ? (
              <p className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-[12.5px] text-muted">Pick a service to see open times.</p>
            ) : grouped.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line px-3 py-6 text-center">
                <p className="text-[12.5px] font-medium text-charcoal">No open times on {dayLabel(dateKeyValue, tz, { weekday: 'long', month: 'short', day: 'numeric' })}</p>
                <p className="mt-1 text-[11.5px] text-muted">{WEEKDAYS_LONG[new Date(`${dateKeyValue}T12:00:00Z`).getUTCDay()]} may be a day off, or the team is fully booked. Try another day.</p>
              </div>
            ) : (
              <div className="max-h-[168px] overflow-y-auto rounded-lg border border-line p-2">
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                  {grouped.map((s) => {
                    const staffNames = s.staffIds.map((id) => db.staff.find((x) => x.id === id)?.name?.split(' ')[0]).filter(Boolean).join(', ');
                    return (
                      <button
                        key={s.iso}
                        type="button"
                        onClick={() => setSlot(s.iso)}
                        title={staffNames}
                        className={cn('rounded-md border px-1 py-1.5 text-[11.5px] font-semibold transition-colors',
                          slot === s.iso ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-charcoal hover:border-primary/50 hover:bg-primary-soft/50')}
                      >
                        {timeLabel(s.iso, tz)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {slot ? (
              <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-muted">
                <Clock className="h-3.5 w-3.5" /> {dayLabel(slot, tz, { weekday: 'long', month: 'short', day: 'numeric' })} at {timeLabel(slot, tz)}
                {service ? ` · ${service.duration_min} min` : ''}
              </p>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Status">
              <Select value={status} onChange={(e) => setStatus(e.target.value as any)} aria-label="Booking status">
                <option value="confirmed">Confirmed</option>
                <option value="pending">Pending (needs a call)</option>
              </Select>
            </Field>
            <Field label="Notes" hint="Visible to the team only.">
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Allergies, parking, anything useful" aria-label="Booking notes" />
            </Field>
          </div>

          {depositAmount > 0 ? (
            <div className="rounded-lg border border-line bg-canvas px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-charcoal"><CreditCard className="h-3.5 w-3.5 text-primary" /> Deposit {money2(depositAmount, business?.currency)} ({business?.deposit_pct}% of {money2(service?.price, business?.currency)})</p>
              <label className="mt-2 flex items-center gap-2 text-[12px] text-muted">
                <input type="checkbox" checked={depositPaid} onChange={(e) => setDepositPaid(e.target.checked)} className="h-3.5 w-3.5 rounded border-line accent-[var(--primary)]" />
                Deposit already taken
              </label>
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" onClick={submit} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {editing ? 'Save new time' : 'Create booking'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ detail */

export function BookingDetail({ booking, open, onClose }: { booking: Booking | null; open: boolean; onClose: () => void }) {
  const { db, business, insert, update, remove, logActivity } = useBook();
  const tz = business?.timezone ?? 'Africa/Cairo';
  const [mode, setMode] = useState<null | 'complete' | 'noshow' | 'cancel'>(null);
  const [method, setMethod] = useState<'card' | 'cash' | 'transfer'>('card');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [reschedule, setReschedule] = useState(false);

  useEffect(() => { setMode(null); setReason(''); setMethod('card'); }, [booking?.id, open]);

  if (!booking) return null;
  const service = db.services.find((s) => s.id === booking.service_id);
  const staff = db.staff.find((s) => s.id === booking.staff_id);
  const customer = db.customers.find((c) => c.id === booking.customer_id);
  const payments = db.payments.filter((p) => p.booking_id === booking.id);
  const paid = payments.filter((p) => p.status === 'paid').reduce((a, p) => a + Number(p.amount), 0);
  const due = payments.filter((p) => p.status === 'due').reduce((a, p) => a + Number(p.amount), 0);

  const complete = async () => {
    setBusy(true);
    try {
      const ok = await update('bookings', booking.id, { status: 'completed' });
      if (!ok) return;
      const alreadyPaid = paid;
      if (Number(booking.price) - alreadyPaid > 0) {
        await insert('payments', {
          booking_id: booking.id, amount: Number(booking.price) - alreadyPaid,
          kind: 'balance', method, status: 'paid',
        });
      }
      logActivity('booking', `${booking.reference} marked completed`, booking.id);
      toast.success('Booking completed and payment recorded');
      onClose();
    } finally { setBusy(false); }
  };

  const noShow = async () => {
    setBusy(true);
    try {
      const ok = await update('bookings', booking.id, { status: 'no_show' });
      if (!ok) return;
      if (Number(business?.no_show_fee ?? 0) > 0) {
        await insert('payments', {
          booking_id: booking.id, amount: Number(business?.no_show_fee), kind: 'no_show_fee', method, status: 'paid',
          note: 'No-show fee',
        });
      }
      logActivity('booking', `${booking.reference} marked as a no-show`, booking.id);
      toast.success('Marked as no-show');
      onClose();
    } finally { setBusy(false); }
  };

  const cancel = async () => {
    setBusy(true);
    try {
      const ok = await update('bookings', booking.id, {
        status: 'cancelled', cancelled_at: new Date().toISOString(), cancel_reason: reason.trim() || 'Cancelled by the studio',
      });
      if (!ok) return;
      if (booking.deposit_paid && Number(booking.deposit_amount) > 0) {
        await insert('payments', {
          booking_id: booking.id, amount: Number(booking.deposit_amount), kind: 'refund', method: 'card', status: 'refunded',
          note: 'Deposit refunded on cancellation',
        });
      }
      logActivity('booking', `${booking.reference} cancelled${reason ? `: ${reason}` : ''}`, booking.id);
      toast.success('Booking cancelled');
      onClose();
    } finally { setBusy(false); }
  };

  const destroy = async () => {
    setBusy(true);
    try {
      const ok = await remove('bookings', booking.id);
      if (ok) { toast.success('Booking deleted'); onClose(); }
    } finally { setBusy(false); }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
        <SheetContent>
          <SheetHeader>
            <div className="flex items-center gap-2">
              <SheetTitle>{booking.reference}</SheetTitle>
              <BookingStatusBadge status={booking.status} />
            </div>
            <p className="mt-1 text-[12.5px] text-muted">
              {dayLabel(booking.starts_at, tz, { weekday: 'long', month: 'long', day: 'numeric' })} · {timeLabel(booking.starts_at, tz)} – {timeLabel(booking.ends_at, tz)} ({durationOf(booking)} min)
            </p>
          </SheetHeader>
          <SheetBody className="space-y-5">
            <div className="flex items-center gap-3">
              <Avatar name={customer?.name} color="#7657E8" size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-charcoal">{customer?.name ?? 'Guest'}</p>
                <p className="truncate text-[12px] text-muted">{customer?.email ?? '—'} {customer?.phone ? `· ${customer.phone}` : ''}</p>
              </div>
              {customer ? <Link href={`/customers/?c=${customer.id}`} className="text-[11.5px] font-semibold text-primary-ink hover:underline">Profile</Link> : null}
            </div>

            <div className="rounded-card border border-line bg-canvas/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[13px] font-semibold text-charcoal">{service?.name ?? 'Service removed'}</p>
                  <p className="mt-0.5 text-[11.5px] text-muted">with {staff?.name ?? 'Unassigned'}{staff?.title ? ` · ${staff.title}` : ''}</p>
                </div>
                <p className="num text-[15px] font-semibold text-charcoal">{money2(booking.price, business?.currency)}</p>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-[11.5px]">
                <div><p className="text-subtle">Deposit</p><p className="num mt-0.5 font-semibold text-charcoal">{money2(booking.deposit_amount, business?.currency)}</p></div>
                <div><p className="text-subtle">Paid</p><p className="num mt-0.5 font-semibold text-[#2F7D57]">{money2(paid, business?.currency)}</p></div>
                <div><p className="text-subtle">Due</p><p className={cn('num mt-0.5 font-semibold', due > 0 ? 'text-[#A33A25]' : 'text-charcoal')}>{money2(due, business?.currency)}</p></div>
              </div>
            </div>

            {booking.notes ? (
              <div>
                <p className="eyebrow mb-1">Notes</p>
                <p className="rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] leading-relaxed text-charcoal">{booking.notes}</p>
              </div>
            ) : null}

            <div>
              <p className="eyebrow mb-2">Payments</p>
              {payments.length === 0 ? (
                <p className="text-[12px] text-muted">No payments recorded.</p>
              ) : (
                <ul className="space-y-1.5">
                  {payments.map((p) => (
                    <li key={p.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                      <div>
                        <p className="text-[12.5px] font-medium capitalize text-charcoal">{p.kind.replace('_', ' ')} · {p.method}</p>
                        <p className="text-[11px] text-subtle">{dayLabel(p.created_at, tz)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="num text-[12.5px] font-semibold text-charcoal">{money2(p.amount, business?.currency)}</span>
                        <PaymentStatusBadge status={p.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {mode ? (
              <div className="rounded-card border border-line bg-canvas/60 p-4">
                <p className="text-[12.5px] font-semibold text-charcoal">
                  {mode === 'complete' ? 'Complete this booking' : mode === 'noshow' ? 'Charge a no-show fee' : 'Cancel this booking'}
                </p>
                {mode === 'cancel' ? (
                  <Input className="mt-2" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)" aria-label="Cancellation reason" />
                ) : (
                  <div className="mt-2">
                    <Select value={method} onChange={(e) => setMethod(e.target.value as any)} aria-label="Payment method">
                      <option value="card">Card</option>
                      <option value="cash">Cash</option>
                      <option value="transfer">Transfer</option>
                    </Select>
                  </div>
                )}
                <div className="mt-3 flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setMode(null)}>Back</Button>
                  <Button size="sm" disabled={busy} onClick={mode === 'complete' ? complete : mode === 'noshow' ? noShow : cancel}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {mode === 'complete' ? 'Complete & record payment' : mode === 'noshow' ? 'Mark no-show' : 'Cancel booking'}
                  </Button>
                </div>
              </div>
            ) : null}
          </SheetBody>

          <SheetFooter className="flex-wrap justify-between gap-2">
            {booking.status === 'confirmed' || booking.status === 'pending' ? (
              <>
                <Button size="sm" variant="secondary" onClick={() => setReschedule(true)}><CalendarClock className="h-4 w-4" /> Reschedule</Button>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setMode('noshow')}><UserX className="h-4 w-4" /> No-show</Button>
                  <Button size="sm" variant="outline" onClick={() => setMode('cancel')}><X className="h-4 w-4" /> Cancel</Button>
                  <Button size="sm" onClick={() => setMode('complete')}><Check className="h-4 w-4" /> Complete</Button>
                </div>
              </>
            ) : (
              <div className="flex w-full items-center justify-between">
                <p className="text-[11.5px] text-subtle">This booking is {booking.status.replace('_', ' ')}.</p>
                <Button size="sm" variant="ghost" onClick={destroy} disabled={busy}><Trash2 className="h-4 w-4" /> Delete</Button>
              </div>
            )}
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <NewBookingDialog open={reschedule} onOpenChange={setReschedule} booking={booking} onSaved={() => onClose()} />
    </>
  );
}
