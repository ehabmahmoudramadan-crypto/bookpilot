'use client';
import { useMemo, useState } from 'react';
import { Clock, Loader2, Pencil, Plus, Scissors, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useBook, useDerived } from '@/lib/data/store';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Avatar } from '@/components/ui/avatar';
import { Empty } from '@/components/ui/empty';
import { money2 } from '@/lib/utils';
import type { Service } from '@/lib/types';

export default function ServicesPage() {
  const { db, business, me, insert, update, remove, logActivity } = useBook();
  const d = useDerived();
  const currency = business?.currency ?? 'USD';
  const canEdit = me?.role === 'owner' || me?.role === 'manager';
  const [editing, setEditing] = useState<Service | null>(null);
  const [open, setOpen] = useState(false);

  const grouped = useMemo(() => {
    const map = new Map<string, Service[]>();
    db.services.forEach((s) => {
      const k = s.category || 'Other';
      map.set(k, [...(map.get(k) ?? []), s]);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [db.services]);

  const bookingsFor = (id: string) => db.bookings.filter((b) => b.service_id === id);
  const revenueFor = (id: string) => bookingsFor(id).filter((b) => b.status === 'completed').reduce((a, b) => a + Number(b.price), 0);

  return (
    <>
      <PageHeader
        eyebrow="Catalogue"
        title="Services"
        description="Every bookable service, how long it takes and what it costs. Duration drives the calendar; price drives the reports."
        actions={canEdit ? <Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="h-4 w-4" /> New service</Button> : <Badge tone="neutral">Read-only for your role</Badge>}
      />

      {db.services.length === 0 ? (
        <Empty icon={<Scissors className="h-5 w-5" />} title="No services yet" description="Add the first thing a customer can book: a cut, a session, a class."
          action={canEdit ? <Button size="sm" onClick={() => { setEditing(null); setOpen(true); }}><Plus className="h-3.5 w-3.5" /> New service</Button> : undefined} />
      ) : grouped.map(([category, services]) => (
        <section key={category} className="mb-7">
          <div className="mb-2.5 flex items-center gap-2">
            <h2 className="h2">{category}</h2>
            <Badge tone="outline">{services.length}</Badge>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {services.map((s) => {
              const staffIds = db.service_staff.filter((ss) => ss.service_id === s.id).map((ss) => ss.staff_id);
              const staff = db.staff.filter((x) => staffIds.includes(x.id));
              return (
                <Card key={s.id} className="card-pad animate-slide-up">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-charcoal">{s.name}</p>
                      <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-muted">{s.description || 'No description'}</p>
                    </div>
                    {!s.active ? <Badge tone="neutral">Hidden</Badge> : null}
                  </div>
                  <div className="mt-3 flex items-center gap-3 text-[12px] text-charcoal">
                    <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-subtle" /> {s.duration_min} min</span>
                    <span className="num font-semibold">{money2(s.price, currency)}</span>
                    {s.deposit_required ? <Badge tone="primary">deposit</Badge> : null}
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                    <div className="flex items-center gap-1.5">
                      {staff.length ? staff.map((x) => <Avatar key={x.id} name={x.name} color={x.color} size={24} />) : <span className="text-[11.5px] text-subtle">Nobody assigned</span>}
                      <span className="ml-1 text-[11px] text-subtle">{bookingsFor(s.id).length} booked · {money2(revenueFor(s.id), currency)}</span>
                    </div>
                    {canEdit ? (
                      <div className="flex items-center gap-1">
                        <Switch checked={s.active} onCheckedChange={async (v) => {
                          const ok = await update('services', s.id, { active: v });
                          if (ok) toast.success(v ? `${s.name} is bookable again` : `${s.name} hidden from booking`);
                        }} aria-label={`Toggle ${s.name}`} />
                        <Button size="iconSm" variant="ghost" onClick={() => { setEditing(s); setOpen(true); }} aria-label={`Edit ${s.name}`}><Pencil className="h-3.5 w-3.5" /></Button>
                      </div>
                    ) : null}
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      ))}

      <ServiceDialog
        open={open}
        onOpenChange={setOpen}
        service={editing}
        onSave={async (values, staffIds) => {
          if (editing) {
            const ok = await update('services', editing.id, values);
            if (!ok) return false;
            await syncStaff(editing.id, staffIds);
            logActivity('service', `Service updated: ${values.name}`);
            toast.success('Service updated');
          } else {
            const created = await insert('services', values);
            if (!created) return false;
            await syncStaff(created.id, staffIds);
            logActivity('service', `New service added: ${values.name}`);
            toast.success('Service created');
          }
          return true;
        }}
        onDelete={editing ? async () => {
          if (bookingsFor(editing.id).length > 0) { toast.error('This service has bookings. Hide it instead of deleting.'); return false; }
          const ok = await remove('services', editing.id);
          if (ok) { logActivity('service', `Service deleted: ${editing.name}`); toast.success('Service deleted'); }
          return ok;
        } : undefined}
      />
    </>
  );

  async function syncStaff(serviceId: string, staffIds: string[]) {
    const current = db.service_staff.filter((ss) => ss.service_id === serviceId);
    const toAdd = staffIds.filter((id) => !current.some((c) => c.staff_id === id));
    const toRemove = current.filter((c) => !staffIds.includes(c.staff_id));
    for (const row of toRemove) await remove('service_staff', row.id);
    for (const id of toAdd) await insert('service_staff', { service_id: serviceId, staff_id: id });
  }
}

function ServiceDialog({ open, onOpenChange, service, onSave, onDelete }: {
  open: boolean; onOpenChange: (o: boolean) => void; service: Service | null;
  onSave: (values: Record<string, any>, staffIds: string[]) => Promise<boolean>;
  onDelete?: () => Promise<boolean>;
}) {
  const { db, business } = useBook();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [duration, setDuration] = useState('45');
  const [price, setPrice] = useState('50');
  const [deposit, setDeposit] = useState(false);
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);
  const [staffIds, setStaffIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState('');

  // re-seed the form whenever a different service is opened
  const signature = `${open}-${service?.id ?? 'new'}`;
  if (signature !== key) {
    setKey(signature);
    setName(service?.name ?? '');
    setCategory(service?.category ?? '');
    setDuration(String(service?.duration_min ?? 45));
    setPrice(String(service?.price ?? 50));
    setDeposit(Boolean(service?.deposit_required));
    setDescription(service?.description ?? '');
    setActive(service?.active ?? true);
    setStaffIds(service ? db.service_staff.filter((ss) => ss.service_id === service.id).map((ss) => ss.staff_id) : db.staff.filter((s) => s.active).map((s) => s.id));
  }

  const submit = async () => {
    if (!name.trim()) { toast.error('Give the service a name'); return; }
    setBusy(true);
    try {
      const ok = await onSave({
        name: name.trim(), category: category.trim() || 'Other', duration_min: Number(duration) || 30,
        price: Number(price) || 0, deposit_required: deposit, description: description.trim() || null,
        active, color: service?.color ?? 'lavender',
      }, staffIds);
      if (ok) onOpenChange(false);
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent wide className="max-h-[92vh] overflow-y-auto">
        <DialogTitle>{service ? `Edit ${service.name}` : 'New service'}</DialogTitle>
        <DialogDescription>Duration and price are what the calendar and the reports use.</DialogDescription>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Signature cut & finish" aria-label="Service name" /></Field>
          <Field label="Category"><Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Hair, Skin, Nails…" aria-label="Category" /></Field>
          <Field label="Duration (minutes)"><Input type="number" min={5} step={5} value={duration} onChange={(e) => setDuration(e.target.value)} aria-label="Duration" /></Field>
          <Field label={`Price (${business?.currency ?? 'USD'})`}><Input type="number" min={0} step={1} value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Price" /></Field>
          <Field label="Description" className="sm:col-span-2"><Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What the customer gets" aria-label="Description" /></Field>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-lg border border-line px-3.5 py-3">
            <div>
              <p className="text-[12.5px] font-semibold text-charcoal">Deposit required</p>
              <p className="text-[11px] text-muted">Flags this service for a deposit on the public page.</p>
            </div>
            <Switch checked={deposit} onCheckedChange={setDeposit} aria-label="Deposit required" />
          </div>
          <div className="flex items-center justify-between rounded-lg border border-line px-3.5 py-3">
            <div>
              <p className="text-[12.5px] font-semibold text-charcoal">Bookable</p>
              <p className="text-[11px] text-muted">Hidden services stay off the public page.</p>
            </div>
            <Switch checked={active} onCheckedChange={setActive} aria-label="Bookable" />
          </div>
        </div>

        <div className="mt-4">
          <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-charcoal"><Users className="h-3.5 w-3.5" /> Who delivers it</p>
          <div className="flex flex-wrap gap-1.5">
            {db.staff.filter((s) => s.active).map((s) => {
              const on = staffIds.includes(s.id);
              return (
                <button key={s.id} type="button" onClick={() => setStaffIds((prev) => on ? prev.filter((x) => x !== s.id) : [...prev, s.id])}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${on ? 'border-primary bg-primary-soft text-primary-ink' : 'border-line bg-surface text-muted'}`}>
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
                  {s.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between">
          {onDelete ? <Button variant="ghost" size="sm" className="text-[#A33A25]" onClick={async () => { if (await onDelete()) onOpenChange(false); }}><Trash2 className="h-4 w-4" /> Delete</Button> : <span />}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={submit} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{service ? 'Save changes' : 'Create service'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
