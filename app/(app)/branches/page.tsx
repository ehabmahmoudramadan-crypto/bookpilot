'use client';
import { useEffect, useState } from 'react';
import { Building2, Loader2, MapPin, Pencil, Phone, Plus, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useBook } from '@/lib/data/store';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { Empty } from '@/components/ui/empty';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import type { Branch } from '@/lib/types';

const ZONES = ['Africa/Cairo', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'Asia/Dubai', 'UTC'];

export default function BranchesPage() {
  const { db, business, me, insert, update, remove, logActivity } = useBook();
  const canEdit = me?.role === 'owner' || me?.role === 'manager';
  const [editing, setEditing] = useState<Branch | null>(null);
  const [open, setOpen] = useState(false);

  const staffFor = (branchId: string) => db.staff.filter((s) => s.branch_id === branchId);
  const bookingsFor = (branchId: string) => db.bookings.filter((b) => b.branch_id === branchId && b.status !== 'cancelled');

  return (
    <>
      <PageHeader
        eyebrow="Business"
        title="Branches"
        description="Every location you take bookings at. Staff belong to a branch and their appointments follow them."
        actions={canEdit ? <Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="h-4 w-4" /> New branch</Button> : <Badge tone="neutral">Read-only for your role</Badge>}
      />

      {db.branches.length === 0 ? (
        <Empty
          icon={<Building2 className="h-5 w-5" />}
          title="No branches yet"
          description="Add the first location so appointments and staff have somewhere to belong."
          action={canEdit ? <Button size="sm" onClick={() => { setEditing(null); setOpen(true); }}><Plus className="h-3.5 w-3.5" /> New branch</Button> : undefined}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {db.branches.map((b) => {
            const staff = staffFor(b.id);
            return (
              <Card key={b.id} className="card-pad animate-slide-up">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-semibold text-charcoal">{b.name}</p>
                    <p className="mt-0.5 flex items-center gap-1 truncate text-[12px] text-muted"><MapPin className="h-3 w-3 shrink-0" /> {b.address ?? 'No address set'}</p>
                    {b.phone ? <p className="mt-0.5 flex items-center gap-1 text-[12px] text-muted"><Phone className="h-3 w-3" /> {b.phone}</p> : null}
                  </div>
                  {!b.active ? <Badge tone="neutral">closed</Badge> : null}
                </div>
                {b.notes ? <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-muted">{b.notes}</p> : null}

                <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-canvas/70 p-3 text-center">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-subtle">Staff</p>
                    <p className="num text-[14px] font-semibold text-charcoal">{staff.length}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-subtle">Appointments</p>
                    <p className="num text-[14px] font-semibold text-charcoal">{bookingsFor(b.id).length}</p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                  <div className="flex items-center gap-1.5">
                    {staff.length ? staff.slice(0, 4).map((s) => <Avatar key={s.id} name={s.name} color={s.color} size={24} />) : <span className="flex items-center gap-1 text-[11.5px] text-subtle"><Users className="h-3.5 w-3.5" /> Nobody assigned</span>}
                  </div>
                  {canEdit ? (
                    <div className="flex items-center gap-1">
                      <Switch checked={b.active} onCheckedChange={async (v) => {
                        const ok = await update('branches', b.id, { active: v });
                        if (ok) toast.success(v ? `${b.name} is open for bookings` : `${b.name} closed`);
                      }} aria-label={`Toggle ${b.name}`} />
                      <Button size="iconSm" variant="ghost" onClick={() => { setEditing(b); setOpen(true); }} aria-label={`Edit ${b.name}`}><Pencil className="h-3.5 w-3.5" /></Button>
                    </div>
                  ) : null}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <BranchDialog
        open={open}
        onOpenChange={setOpen}
        branch={editing}
        defaultTimezone={business?.timezone ?? 'Africa/Cairo'}
        staff={db.staff}
        onSave={async (values, staffIds) => {
          if (editing) {
            const ok = await update('branches', editing.id, values);
            if (!ok) return false;
            await syncStaff(editing.id, staffIds);
            logActivity('branch', `Branch updated: ${values.name}`);
            toast.success('Branch updated');
          } else {
            const created = await insert('branches', values);
            if (!created) return false;
            await syncStaff(created.id, staffIds);
            logActivity('branch', `New branch added: ${values.name}`);
            toast.success('Branch created');
          }
          return true;
        }}
        onDelete={editing ? async () => {
          if (bookingsFor(editing.id).length > 0) { toast.error('This branch has appointments. Close it instead of deleting.'); return false; }
          const ok = await remove('branches', editing.id);
          if (ok) { logActivity('branch', `Branch deleted: ${editing.name}`); toast.success('Branch deleted'); }
          return ok;
        } : undefined}
      />
    </>
  );

  async function syncStaff(branchId: string, staffIds: string[]) {
    for (const s of db.staff) {
      const shouldBelong = staffIds.includes(s.id);
      if (shouldBelong && s.branch_id !== branchId) await update('staff', s.id, { branch_id: branchId });
      if (!shouldBelong && s.branch_id === branchId) await update('staff', s.id, { branch_id: null });
    }
  }
}

function BranchDialog({ open, onOpenChange, branch, defaultTimezone, staff, onSave, onDelete }: {
  open: boolean; onOpenChange: (o: boolean) => void; branch: Branch | null; defaultTimezone: string;
  staff: { id: string; name: string; color: string; branch_id: string | null }[];
  onSave: (values: Record<string, any>, staffIds: string[]) => Promise<boolean>;
  onDelete?: () => Promise<boolean>;
}) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [timezone, setTimezone] = useState(defaultTimezone);
  const [notes, setNotes] = useState('');
  const [active, setActive] = useState(true);
  const [staffIds, setStaffIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [sig, setSig] = useState('');

  const signature = `${open}-${branch?.id ?? 'new'}`;
  useEffect(() => {
    if (signature === sig) return;
    setSig(signature);
    setName(branch?.name ?? '');
    setAddress(branch?.address ?? '');
    setPhone(branch?.phone ?? '');
    setTimezone(branch?.timezone ?? defaultTimezone);
    setNotes(branch?.notes ?? '');
    setActive(branch?.active ?? true);
    setStaffIds(branch ? staff.filter((s) => s.branch_id === branch.id).map((s) => s.id) : []);
  }, [signature, sig, branch, staff, defaultTimezone]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto">
        <DialogTitle>{branch ? `Edit ${branch.name}` : 'New branch'}</DialogTitle>
        <DialogDescription>A branch is a location: it has an address and the staff who work there.</DialogDescription>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Maadi" aria-label="Branch name" /></Field>
          <Field label="Phone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} aria-label="Branch phone" /></Field>
          <Field label="Address" className="sm:col-span-2"><Input value={address} onChange={(e) => setAddress(e.target.value)} aria-label="Branch address" /></Field>
          <Field label="Timezone">
            <Select value={timezone} onChange={(e) => setTimezone(e.target.value)} aria-label="Branch timezone">
              {ZONES.map((z) => <option key={z} value={z}>{z.replace('_', ' ')}</option>)}
            </Select>
          </Field>
          <div className="flex items-end">
            <label className="flex items-center gap-2 text-[12.5px] text-charcoal">
              <Switch checked={active} onCheckedChange={setActive} aria-label="Branch open" /> Open for bookings
            </label>
          </div>
          <Field label="Notes" className="sm:col-span-2"><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything the team should know about this location" aria-label="Branch notes" /></Field>
        </div>

        <div className="mt-4">
          <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-charcoal"><Users className="h-3.5 w-3.5" /> Who works here</p>
          <div className="flex flex-wrap gap-1.5">
            {staff.map((s) => {
              const on = staffIds.includes(s.id);
              return (
                <button key={s.id} type="button" onClick={() => setStaffIds((prev) => on ? prev.filter((x) => x !== s.id) : [...prev, s.id])}
                  className={cn('flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition-colors', on ? 'border-primary bg-primary-soft text-primary-ink' : 'border-line bg-surface text-muted')}>
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
                  {s.name}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-subtle">Someone can only belong to one branch; picking them here moves them.</p>
        </div>

        <div className="mt-5 flex items-center justify-between">
          {onDelete ? <Button variant="ghost" size="sm" className="text-[#A33A25]" onClick={async () => { if (await onDelete()) onOpenChange(false); }}><Trash2 className="h-4 w-4" /> Delete</Button> : <span />}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button disabled={busy} onClick={async () => {
              if (!name.trim()) { toast.error('Give the branch a name'); return; }
              setBusy(true);
              try {
                const ok = await onSave({ name: name.trim(), address: address.trim() || null, phone: phone.trim() || null, timezone, notes: notes.trim() || null, active }, staffIds);
                if (ok) onOpenChange(false);
              } finally { setBusy(false); }
            }}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{branch ? 'Save changes' : 'Create branch'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
