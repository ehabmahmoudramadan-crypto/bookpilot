'use client';
import { useMemo, useState } from 'react';
import { CalendarOff, Clock, Loader2, Plus, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useBook, useDerived } from '@/lib/data/store';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/input';
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { RoleBadge } from '@/components/status';
import { addDays, dayLabel, timeLabel, todayKey, WEEKDAYS, weekStart, rangeFor, utilisationFor, zonedToUtc } from '@/lib/booking';
import { money2, cn } from '@/lib/utils';
import type { Staff } from '@/lib/types';

const COLOR_CHOICES = ['#7657E8', '#3E9C6B', '#C08A2E', '#3B6FA8', '#A34C6B', '#242424'];

function minToTime(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
function timeToMin(v: string) {
  const [h, m] = v.split(':').map(Number);
  return h * 60 + m;
}

export default function StaffPage() {
  const { db, business, me, insert, update, remove, logActivity } = useBook();
  const d = useDerived();
  const tz = business?.timezone ?? 'Africa/Cairo';
  const currency = business?.currency ?? 'USD';
  const canEdit = me?.role === 'owner';
  const canEditHours = me?.role === 'owner' || me?.role === 'manager' || me?.role === 'staff';

  const [openStaff, setOpenStaff] = useState(false);
  const [editing, setEditing] = useState<Staff | null>(null);
  const [hoursFor, setHoursFor] = useState<Staff | null>(null);
  const [offFor, setOffFor] = useState<Staff | null>(null);

  const weekFrom = rangeFor(weekStart(todayKey(tz)), tz).from;
  const weekTo = rangeFor(addDays(weekStart(todayKey(tz)), 7), tz).from;

  const rows = useMemo(() => db.staff.map((s) => {
    const bookings = db.bookings.filter((b) => b.staff_id === s.id);
    const completed = bookings.filter((b) => b.status === 'completed');
    const revenue = completed.reduce((a, b) => a + Number(b.price), 0);
    const utilisation = utilisationFor({ from: weekFrom, to: weekTo, tz, staffIds: [s.id], availability: db.availability, bookings: db.bookings });
    const hours = db.availability.filter((a) => a.staff_id === s.id);
    return { staff: s, bookings: bookings.length, revenue, utilisation, hours };
  }), [db.staff, db.bookings, db.availability, weekFrom, weekTo, tz]);

  return (
    <>
      <PageHeader
        eyebrow="Team"
        title="Staff & availability"
        description="Who takes bookings, what they deliver and when they work. Weekly hours are what the public page offers."
        actions={canEdit ? <Button onClick={() => { setEditing(null); setOpenStaff(true); }}><Plus className="h-4 w-4" /> Add staff</Button> : <Badge tone="neutral">Only the owner can add staff</Badge>}
      />

      <div className="grid gap-3 lg:grid-cols-2">
        {rows.map(({ staff, bookings, revenue, utilisation, hours }) => (
          <Card key={staff.id} className="card-pad animate-slide-up">
            <div className="flex items-start gap-3">
              <Avatar name={staff.name} color={staff.color} size={44} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[14.5px] font-semibold text-charcoal">{staff.name}</p>
                  <RoleBadge role={staff.role} />
                  {!staff.active ? <Badge tone="neutral">inactive</Badge> : null}
                </div>
                <p className="truncate text-[12px] text-muted">{staff.title ?? 'Team member'}{staff.email ? ` · ${staff.email}` : ''}</p>
              </div>
              {canEdit ? (
                <Button size="iconSm" variant="ghost" onClick={() => { setEditing(staff); setOpenStaff(true); }} aria-label={`Edit ${staff.name}`}><Users className="h-4 w-4" /></Button>
              ) : null}
            </div>

            {staff.bio ? <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-muted">{staff.bio}</p> : null}

            <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-canvas/70 p-3 text-center">
              <div><p className="text-[10px] uppercase tracking-wide text-subtle">Bookings</p><p className="num text-[14px] font-semibold text-charcoal">{bookings}</p></div>
              <div><p className="text-[10px] uppercase tracking-wide text-subtle">Revenue</p><p className="num text-[14px] font-semibold text-charcoal">{money2(revenue, currency)}</p></div>
              <div><p className="text-[10px] uppercase tracking-wide text-subtle">This week</p><p className="num text-[14px] font-semibold text-charcoal">{utilisation}%</p></div>
            </div>

            <div className="mt-3">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-subtle">Weekly hours</p>
              <div className="flex flex-wrap gap-1">
                {WEEKDAYS.map((label, idx) => {
                  const w = hours.find((h) => h.weekday === idx);
                  return (
                    <span key={label} className={cn('rounded-md border px-1.5 py-1 text-[10.5px] font-medium', w ? 'border-line bg-surface text-charcoal' : 'border-dashed border-line text-subtle')}>
                      {label} {w ? `${minToTime(w.start_min)}–${minToTime(w.end_min)}` : 'off'}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
              <Button size="sm" variant="outline" onClick={() => setHoursFor(staff)} disabled={!canEditHours}><Clock className="h-3.5 w-3.5" /> Edit hours</Button>
              <Button size="sm" variant="ghost" onClick={() => setOffFor(staff)}><CalendarOff className="h-3.5 w-3.5" /> Time off</Button>
              {db.time_off.filter((t) => t.staff_id === staff.id).length > 0 ? (
                <span className="ml-auto text-[11px] text-subtle">{db.time_off.filter((t) => t.staff_id === staff.id).length} day(s) off booked</span>
              ) : null}
            </div>
          </Card>
        ))}
      </div>

      <StaffDialog
        open={openStaff}
        onOpenChange={setOpenStaff}
        staff={editing}
        onSave={async (values) => {
          if (editing) {
            const ok = await update('staff', editing.id, values);
            if (ok) { toast.success('Staff updated'); logActivity('staff', `Staff updated: ${values.name}`); }
            return ok;
          }
          const created = await insert('staff', values);
          if (!created) return false;
          await insertManySlots(created.id);
          toast.success(`${values.name} added`);
          logActivity('staff', `${values.name} joined the team`);
          return true;
        }}
        onDelete={editing && editing.id !== me?.id ? async () => {
          if (db.bookings.some((b) => b.staff_id === editing.id)) { toast.error('This person has bookings. Deactivate them instead.'); return false; }
          const ok = await remove('staff', editing.id);
          if (ok) toast.success('Staff removed');
          return ok;
        } : undefined}
      />

      <HoursSheet staff={hoursFor} onClose={() => setHoursFor(null)} />
      <TimeOffSheet staff={offFor} onClose={() => setOffFor(null)} />
    </>
  );

  async function insertManySlots(staffId: string) {
    for (const weekday of [1, 2, 3, 4, 5]) {
      await insert('availability', { staff_id: staffId, weekday, start_min: 540, end_min: 1080 });
    }
  }
}

function StaffDialog({ open, onOpenChange, staff, onSave, onDelete }: {
  open: boolean; onOpenChange: (o: boolean) => void; staff: Staff | null;
  onSave: (values: Record<string, any>) => Promise<boolean>; onDelete?: () => Promise<boolean>;
}) {
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('staff');
  const [color, setColor] = useState(COLOR_CHOICES[0]);
  const [bio, setBio] = useState('');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [sig, setSig] = useState('');

  const signature = `${open}-${staff?.id ?? 'new'}`;
  if (signature !== sig) {
    setSig(signature);
    setName(staff?.name ?? ''); setTitle(staff?.title ?? ''); setEmail(staff?.email ?? '');
    setPhone(staff?.phone ?? ''); setRole(staff?.role ?? 'staff'); setColor(staff?.color ?? COLOR_CHOICES[0]);
    setBio(staff?.bio ?? ''); setActive(staff?.active ?? true);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto">
        <DialogTitle>{staff ? `Edit ${staff.name}` : 'Add a staff member'}</DialogTitle>
        <DialogDescription>Staff without a login still appear on the calendar and the public page.</DialogDescription>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} aria-label="Staff name" /></Field>
          <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Colour specialist" aria-label="Title" /></Field>
          <Field label="Email"><Input value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" /></Field>
          <Field label="Phone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} aria-label="Phone" /></Field>
          <Field label="Role"><Select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">
            <option value="staff">Staff</option>
            <option value="manager">Manager</option>
            <option value="owner">Owner</option>
          </Select></Field>
          <Field label="Calendar colour">
            <div className="flex gap-1.5">
              {COLOR_CHOICES.map((c) => (
                <button key={c} type="button" onClick={() => setColor(c)} className={cn('h-9 w-9 rounded-lg border-2 transition-transform', color === c ? 'border-charcoal scale-105' : 'border-transparent')} style={{ background: c }} aria-label={`Colour ${c}`} />
              ))}
            </div>
          </Field>
          <Field label="Bio" className="sm:col-span-2"><Input value={bio} onChange={(e) => setBio(e.target.value)} placeholder="A line customers see on the booking page" aria-label="Bio" /></Field>
        </div>
        <label className="mt-3 flex items-center gap-2 text-[12px] text-muted">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-3.5 w-3.5 accent-[var(--primary)]" /> Taking bookings
        </label>
        <div className="mt-5 flex items-center justify-between">
          {onDelete ? <Button variant="ghost" size="sm" className="text-[#A33A25]" onClick={async () => { if (await onDelete()) onOpenChange(false); }}><Trash2 className="h-4 w-4" /> Remove</Button> : <span />}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button disabled={busy} onClick={async () => {
              if (!name.trim()) { toast.error('A name is required'); return; }
              setBusy(true);
              try {
                const ok = await onSave({ name: name.trim(), title: title.trim() || null, email: email.trim() || null, phone: phone.trim() || null, role, color, bio: bio.trim() || null, active });
                if (ok) onOpenChange(false);
              } finally { setBusy(false); }
            }}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{staff ? 'Save' : 'Add staff'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function HoursSheet({ staff, onClose }: { staff: Staff | null; onClose: () => void }) {
  const { db, business, insert, remove } = useBook();
  const [rows, setRows] = useState<Record<number, { start: string; end: string; on: boolean }>>({});
  const [sig, setSig] = useState('');
  const [busy, setBusy] = useState(false);

  const signature = `${staff?.id ?? ''}`;
  if (signature !== sig) {
    setSig(signature);
    const next: Record<number, { start: string; end: string; on: boolean }> = {};
    WEEKDAYS.forEach((_, idx) => {
      const w = db.availability.find((a) => a.staff_id === staff?.id && a.weekday === idx);
      next[idx] = { start: minToTime(w?.start_min ?? 540), end: minToTime(w?.end_min ?? 1080), on: Boolean(w) };
    });
    setRows(next);
  }

  const save = async () => {
    if (!staff) return;
    setBusy(true);
    try {
      const existing = db.availability.filter((a) => a.staff_id === staff.id);
      for (const row of existing) await remove('availability', row.id);
      for (const [idx, v] of Object.entries(rows)) {
        if (!v.on) continue;
        if (timeToMin(v.end) <= timeToMin(v.start)) { toast.error(`${WEEKDAYS[Number(idx)]}: the end time must be after the start`); continue; }
        await insert('availability', { staff_id: staff.id, weekday: Number(idx), start_min: timeToMin(v.start), end_min: timeToMin(v.end) });
      }
      toast.success(`Hours saved for ${staff.name}`);
      onClose();
    } finally { setBusy(false); }
  };

  return (
    <Sheet open={Boolean(staff)} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{staff?.name} · weekly hours</SheetTitle>
          <p className="mt-1 text-[12px] text-muted">Times are in {business?.timezone}. Off days are not offered on the booking page.</p>
        </SheetHeader>
        <SheetBody className="space-y-2">
          {WEEKDAYS.map((label, idx) => {
            const v = rows[idx] ?? { start: '09:00', end: '18:00', on: false };
            return (
              <div key={label} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2">
                <label className="flex w-[92px] items-center gap-2 text-[12.5px] font-medium text-charcoal">
                  <input type="checkbox" checked={v.on} onChange={(e) => setRows((prev) => ({ ...prev, [idx]: { ...v, on: e.target.checked } }))} className="h-3.5 w-3.5 accent-[var(--primary)]" aria-label={`${label} working`} />
                  {label}
                </label>
                <input type="time" value={v.start} disabled={!v.on} onChange={(e) => setRows((prev) => ({ ...prev, [idx]: { ...v, start: e.target.value } }))} className="h-9 rounded-md border border-line bg-surface px-2 text-[12px] disabled:opacity-40" aria-label={`${label} start`} />
                <span className="text-subtle">–</span>
                <input type="time" value={v.end} disabled={!v.on} onChange={(e) => setRows((prev) => ({ ...prev, [idx]: { ...v, end: e.target.value } }))} className="h-9 rounded-md border border-line bg-surface px-2 text-[12px] disabled:opacity-40" aria-label={`${label} end`} />
              </div>
            );
          })}
        </SheetBody>
        <div className="border-t border-line px-6 py-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save hours</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function TimeOffSheet({ staff, onClose }: { staff: Staff | null; onClose: () => void }) {
  const { db, business, insert, remove } = useBook();
  const tz = business?.timezone ?? 'Africa/Cairo';
  const [date, setDate] = useState(todayKey(tz));
  const [endDate, setEndDate] = useState(todayKey(tz));
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const rows = staff ? db.time_off.filter((t) => t.staff_id === staff.id) : [];

  const add = async () => {
    if (!staff) return;
    if (endDate < date) { toast.error('The end date is before the start date'); return; }
    setBusy(true);
    try {
      const [y, m, d] = date.split('-').map(Number);
      const [y2, m2, d2] = endDate.split('-').map(Number);
      const created = await insert('time_off', {
        staff_id: staff.id,
        starts_at: zonedToUtc(y, m, d, 0, 0, tz).toISOString(),
        ends_at: zonedToUtc(y2, m2, d2, 23, 59, tz).toISOString(),
        reason: reason.trim() || null,
      });
      if (created) { toast.success('Time off added'); setReason(''); }
    } finally { setBusy(false); }
  };

  return (
    <Sheet open={Boolean(staff)} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{staff?.name} · time off</SheetTitle>
          <p className="mt-1 text-[12px] text-muted">Days off block bookings on the calendar and the public page.</p>
        </SheetHeader>
        <SheetBody className="space-y-4">
          <div className="rounded-card border border-line p-4">
            <div className="grid grid-cols-2 gap-2">
              <Field label="From"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-[40px] w-full rounded-btn border border-line bg-surface px-2 text-[12px]" aria-label="Time off from" /></Field>
              <Field label="To"><input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-[40px] w-full rounded-btn border border-line bg-surface px-2 text-[12px]" aria-label="Time off to" /></Field>
            </div>
            <Field label="Reason" className="mt-2"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Annual leave" aria-label="Time off reason" /></Field>
            <Button size="sm" className="mt-3" onClick={add} disabled={busy}>{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} Add time off</Button>
          </div>
          {rows.length === 0 ? <p className="text-[12px] text-muted">No time off booked.</p> : (
            <ul className="space-y-1.5">
              {rows.map((t) => (
                <li key={t.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                  <div>
                    <p className="text-[12.5px] font-medium text-charcoal">{dayLabel(t.starts_at, tz, { month: 'short', day: 'numeric' })} – {dayLabel(t.ends_at, tz, { month: 'short', day: 'numeric' })}</p>
                    <p className="text-[11px] text-subtle">{t.reason ?? 'Time off'}</p>
                  </div>
                  <Button size="iconSm" variant="ghost" onClick={() => remove('time_off', t.id)} aria-label="Remove time off"><Trash2 className="h-3.5 w-3.5" /></Button>
                </li>
              ))}
            </ul>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
