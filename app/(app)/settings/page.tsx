'use client';
import { useEffect, useState } from 'react';
import { Copy, ExternalLink, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useBook } from '@/lib/data/store';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { RoleBadge } from '@/components/status';
import { publicUrl } from '@/lib/booking';
import { money2 } from '@/lib/utils';

const ZONES = ['Africa/Cairo', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Asia/Dubai', 'Asia/Riyadh', 'Asia/Kolkata', 'UTC'];
const CURRENCIES = ['USD', 'EUR', 'GBP', 'EGP', 'AED', 'SAR'];

export default function SettingsPage() {
  const { db, business, me, saveBusiness, update } = useBook();
  const canEdit = me?.role === 'owner' || me?.role === 'manager';
  const isOwner = me?.role === 'owner';
  const [form, setForm] = useState<any>({});
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (business) setForm({ ...business });
  }, [business?.id]);

  const set = (k: string, v: any) => setForm((p: any) => ({ ...p, [k]: v }));
  const url = publicUrl(business);

  const save = async (section: string, keys: string[]) => {
    setBusy(section);
    try {
      const patch: Record<string, any> = {};
      keys.forEach((k) => { patch[k] = form[k]; });
      const ok = await saveBusiness(patch);
      if (ok) toast.success('Saved');
    } finally { setBusy(null); }
  };

  return (
    <>
      <PageHeader eyebrow="Settings" title="Business & booking policy" description="What customers see, what the booking rules are, and who on the team can change them." />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card className="animate-slide-up">
            <CardHeader><div><CardTitle>Business profile</CardTitle><CardDescription>The name, contact details and timezone every booking is stamped in.</CardDescription></div></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <Field label="Business name"><Input value={form.name ?? ''} onChange={(e) => set('name', e.target.value)} disabled={!canEdit} aria-label="Business name" /></Field>
              <Field label="Booking page slug" hint="Lives at /book/?b=your-slug"><Input value={form.slug ?? ''} onChange={(e) => set('slug', e.target.value)} disabled={!canEdit} aria-label="Slug" /></Field>
              <Field label="Timezone">
                <Select value={form.timezone ?? 'Africa/Cairo'} onChange={(e) => set('timezone', e.target.value)} disabled={!canEdit} aria-label="Timezone">
                  {ZONES.map((z) => <option key={z} value={z}>{z.replace('_', ' ')}</option>)}
                </Select>
              </Field>
              <Field label="Currency">
                <Select value={form.currency ?? 'USD'} onChange={(e) => set('currency', e.target.value)} disabled={!canEdit} aria-label="Currency">
                  {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
              </Field>
              <Field label="Phone"><Input value={form.phone ?? ''} onChange={(e) => set('phone', e.target.value)} disabled={!canEdit} aria-label="Phone" /></Field>
              <Field label="Email"><Input value={form.email ?? ''} onChange={(e) => set('email', e.target.value)} disabled={!canEdit} aria-label="Email" /></Field>
              <Field label="Address" className="sm:col-span-2"><Input value={form.address ?? ''} onChange={(e) => set('address', e.target.value)} disabled={!canEdit} aria-label="Address" /></Field>
              <div className="sm:col-span-2">
                <Button size="sm" disabled={!canEdit || busy === 'profile'} onClick={() => save('profile', ['name', 'slug', 'timezone', 'currency', 'phone', 'email', 'address'])}>
                  {busy === 'profile' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save profile
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader><div><CardTitle>Booking policy</CardTitle><CardDescription>Deposits, no-show fees and how the calendar spaces appointments.</CardDescription></div></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <Field label="Deposit (% of price)" hint="0 turns deposits off everywhere."><Input type="number" min={0} max={100} value={form.deposit_pct ?? 0} onChange={(e) => set('deposit_pct', Number(e.target.value))} disabled={!canEdit} aria-label="Deposit percent" /></Field>
              <Field label={`No-show fee (${form.currency ?? 'USD'})`}><Input type="number" min={0} value={form.no_show_fee ?? 0} onChange={(e) => set('no_show_fee', Number(e.target.value))} disabled={!canEdit} aria-label="No-show fee" /></Field>
              <Field label="Free cancellation window (hours)"><Input type="number" min={0} value={form.cancel_window_hours ?? 24} onChange={(e) => set('cancel_window_hours', Number(e.target.value))} disabled={!canEdit} aria-label="Cancellation window" /></Field>
              <Field label="Slot spacing (minutes)" hint="How far apart the offered start times are."><Input type="number" min={5} max={120} step={5} value={form.slot_step_min ?? 15} onChange={(e) => set('slot_step_min', Number(e.target.value))} disabled={!canEdit} aria-label="Slot step" /></Field>
              <div className="flex items-center justify-between rounded-lg border border-line px-3.5 py-3">
                <div><p className="text-[12.5px] font-semibold text-charcoal">Auto-confirm bookings</p><p className="text-[11px] text-muted">Off means every online booking waits for you.</p></div>
                <Switch checked={Boolean(form.auto_confirm)} onCheckedChange={(v) => set('auto_confirm', v)} disabled={!canEdit} aria-label="Auto confirm" />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-line px-3.5 py-3">
                <div><p className="text-[12.5px] font-semibold text-charcoal">Public booking page</p><p className="text-[11px] text-muted">Turn off to take the page down.</p></div>
                <Switch checked={Boolean(form.public_booking)} onCheckedChange={(v) => set('public_booking', v)} disabled={!canEdit} aria-label="Public booking" />
              </div>
              <div className="sm:col-span-2">
                <Button size="sm" disabled={!canEdit || busy === 'policy'} onClick={() => save('policy', ['deposit_pct', 'no_show_fee', 'cancel_window_hours', 'slot_step_min', 'auto_confirm', 'public_booking'])}>
                  {busy === 'policy' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save policy
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader><div><CardTitle>Public page</CardTitle><CardDescription>The words at the top of the page customers book on.</CardDescription></div></CardHeader>
            <CardContent className="grid gap-3">
              <Field label="Headline"><Input value={form.headline ?? ''} onChange={(e) => set('headline', e.target.value)} disabled={!canEdit} aria-label="Headline" /></Field>
              <Field label="About"><Textarea rows={3} value={form.about ?? ''} onChange={(e) => set('about', e.target.value)} disabled={!canEdit} aria-label="About" /></Field>
              <div>
                <Button size="sm" disabled={!canEdit || busy === 'public'} onClick={() => save('public', ['headline', 'about'])}>
                  {busy === 'public' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save page copy
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="animate-slide-up border-primary/30 bg-gradient-to-br from-primary-soft/60 to-surface">
            <CardHeader><CardTitle>Your booking link</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <p className="break-all rounded-lg border border-line bg-surface px-3 py-2 text-[11.5px] text-charcoal">{url}</p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(url); toast.success('Link copied'); } catch { toast.error('Copy failed — select the link instead'); } }}><Copy className="h-3.5 w-3.5" /> Copy</Button>
                <Button size="sm" asChild><a href={url} target="_blank" rel="noreferrer"><ExternalLink className="h-3.5 w-3.5" /> Open</a></Button>
              </div>
              <p className="text-[11px] leading-relaxed text-muted">No account needed. Customers pick a service, a person and a time; the booking lands on your calendar immediately.</p>
            </CardContent>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader><div><CardTitle>Team & roles</CardTitle><CardDescription>Owners and managers can change settings; staff can work the calendar.</CardDescription></div></CardHeader>
            <CardContent className="space-y-2">
              {db.staff.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium text-charcoal">{s.name}{s.id === me?.id ? ' (you)' : ''}</p>
                    <p className="truncate text-[11px] text-subtle">{s.email ?? 'no login'}</p>
                  </div>
                  {isOwner && s.id !== me?.id ? (
                    <Select className="h-8 w-[110px] text-[11.5px]" value={s.role} onChange={async (e) => {
                      const ok = await update('staff', s.id, { role: e.target.value });
                      if (ok) toast.success(`${s.name} is now ${e.target.value}`);
                    }} aria-label={`Role for ${s.name}`}>
                      <option value="staff">Staff</option>
                      <option value="manager">Manager</option>
                      <option value="owner">Owner</option>
                    </Select>
                  ) : <RoleBadge role={s.role} />}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader><CardTitle>Plan</CardTitle><Badge tone="primary">Studio</Badge></CardHeader>
            <CardContent className="space-y-1.5 text-[12px]">
              <p className="flex justify-between"><span className="text-muted">Services</span><span className="num font-semibold">{db.services.length} / unlimited</span></p>
              <p className="flex justify-between"><span className="text-muted">Staff</span><span className="num font-semibold">{db.staff.length} / 8</span></p>
              <p className="flex justify-between"><span className="text-muted">Deposit on a {money2(100, form.currency)} service</span><span className="num font-semibold">{money2((100 * Number(form.deposit_pct ?? 0)) / 100, form.currency)}</span></p>
              <p className="pt-2 text-[11px] leading-relaxed text-muted">The demo workspace runs on the Studio plan. Billing is not connected in this pilot build.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
