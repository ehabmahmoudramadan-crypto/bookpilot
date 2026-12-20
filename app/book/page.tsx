'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CalendarPlus, Check, Clock, Loader2, MapPin, Phone, Sparkles, User } from 'lucide-react';
import { toast } from 'sonner';
import { getSupabase, supabaseConfigured } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/input';
import { addDays, dayLabel, todayKey, timeLabel } from '@/lib/booking';
import { money2 } from '@/lib/utils';
import type { PublicBusiness, PublicService, PublicStaff } from '@/lib/types';
import { cn } from '@/lib/utils';

interface Slot { slot_start: string; staff_id: string }

export default function PublicBookingPage() {
  const [slug, setSlug] = useState('glow-studio');
  const [biz, setBiz] = useState<PublicBusiness | null>(null);
  const [services, setServices] = useState<PublicService[]>([]);
  const [staff, setStaff] = useState<PublicStaff[]>([]);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState<string | null>(null);

  const [serviceId, setServiceId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [dateKey, setDateKey] = useState('');
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<any>(null);
  const [step, setStep] = useState(1);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setSlug(params.get('b') || 'glow-studio');
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) { setMissing('The booking page is not configured.'); setLoading(false); return; }
    const sb = getSupabase();
    (async () => {
      const [{ data: b, error: bErr }, { data: cat }] = await Promise.all([
        sb.rpc('bp_public_business', { p_slug: slug }),
        sb.rpc('bp_public_catalog', { p_slug: slug }),
      ]);
      if (bErr || !b) { setMissing('This booking page is not available.'); setLoading(false); return; }
      setBiz(b as PublicBusiness);
      setServices(((cat as any)?.services ?? []) as PublicService[]);
      setStaff(((cat as any)?.staff ?? []) as PublicStaff[]);
      setDateKey(todayKey((b as PublicBusiness).timezone));
      setLoading(false);
    })();
  }, [slug]);

  const tz = biz?.timezone ?? 'Africa/Cairo';
  const service = services.find((s) => s.id === serviceId) ?? null;
  const eligible = useMemo(() => (service ? staff.filter((s) => s.services.includes(service.id)) : staff), [staff, service]);

  const loadSlots = useCallback(async (day: string, svc: string, stf: string) => {
    if (!svc) return;
    setSlotsLoading(true);
    try {
      const sb = getSupabase();
      const { data, error } = await sb.rpc('bp_public_slots', { p_slug: slug, p_service: svc, p_staff: stf || null, p_from: day, p_days: 1 });
      setSlots(error ? [] : ((data ?? []) as Slot[]));
    } finally { setSlotsLoading(false); }
  }, [slug]);

  useEffect(() => {
    if (serviceId && dateKey) loadSlots(dateKey, serviceId, staffId);
  }, [serviceId, dateKey, staffId, loadSlots]);

  const byTime = useMemo(() => {
    const map = new Map<string, string[]>();
    slots.forEach((s) => map.set(s.slot_start, [...(map.get(s.slot_start) ?? []), s.staff_id]));
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [slots]);

  const deposit = service && biz && biz.deposit_pct > 0 ? Math.round(Number(service.price) * Number(biz.deposit_pct)) / 100 : 0;

  const confirm = async () => {
    if (!service || !slot) return;
    if (!name.trim()) { return; }
    setBusy(true);
    try {
      const sb = getSupabase();
      const { data, error } = await sb.rpc('bp_public_book', {
        p_slug: slug, p_service: service.id, p_staff: slot.staff_id, p_start: slot.slot_start,
        p_name: name.trim(), p_email: email.trim() || null, p_phone: phone.trim() || null, p_notes: notes.trim() || null,
      });
      if (error) {
        const msg = /taken|conflict|23P01|exclusion/i.test(error.message) ? 'That time was just taken. Please pick another slot.' : error.message;
        toast.error(msg);
        if (/taken|conflict|23P01|exclusion/i.test(error.message)) loadSlots(dateKey, service.id, staffId);
        return;
      }
      setDone(data);
      setStep(5);
    } finally { setBusy(false); }
  };

  const downloadIcs = () => {
    if (!done) return;
    const start = new Date(done.starts_at);
    const end = new Date(done.ends_at);
    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BookPilot//EN', 'BEGIN:VEVENT',
      `UID:${done.id}@bookpilot`, `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(start)}`, `DTEND:${fmt(end)}`,
      `SUMMARY:${done.service} at ${biz?.name}`, `DESCRIPTION:Booking ${done.reference}`, `LOCATION:${biz?.address ?? ''}`,
      'END:VEVENT', 'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `booking-${done.reference}.ics`; a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="grid min-h-screen place-items-center bg-canvas"><div className="h-2 w-40 rounded-full skeleton" /></div>;
  }

  if (missing || !biz) {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas px-5">
        <div className="max-w-sm text-center">
          <Sparkles className="mx-auto h-8 w-8 text-primary" />
          <h1 className="h1 mt-3">Booking page unavailable</h1>
          <p className="mt-2 text-[13px] text-muted">{missing ?? 'This business is not taking online bookings right now.'}</p>
          <Button className="mt-5" asChild><Link href="/login/">Go to BookPilot</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas">
      <div className="relative overflow-hidden border-b border-line bg-gradient-to-br from-lavender/70 via-canvas to-mint/40">
        <div className="mx-auto max-w-[860px] px-5 py-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-charcoal">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-charcoal text-white"><CalendarPlus className="h-3.5 w-3.5" /></span>
              BookPilot
            </div>
            <Link href="/login/" className="text-[11.5px] font-medium text-muted hover:text-charcoal">Business owner? Sign in</Link>
          </div>
          <h1 className="mt-7 max-w-[560px] text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-charcoal">{biz.name}</h1>
          <p className="mt-2 max-w-[520px] text-[14px] leading-relaxed text-[#4A4843]">{biz.headline ?? biz.about ?? 'Book an appointment online.'}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
            {biz.address ? <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {biz.address}</span> : null}
            {biz.phone ? <span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {biz.phone}</span> : null}
            <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> Times shown in {tz.split('/')[1]?.replace('_', ' ')}</span>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[860px] px-5 py-7">
        {step < 5 ? (
          <div className="mb-5 flex items-center gap-2">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="flex flex-1 items-center gap-2">
                <span className={cn('grid h-6 w-6 place-items-center rounded-full text-[11px] font-semibold', step >= n ? 'bg-charcoal text-white' : 'bg-[#EFEDE7] text-subtle')}>{step > n ? <Check className="h-3 w-3" /> : n}</span>
                <span className={cn('text-[11.5px] font-medium', step >= n ? 'text-charcoal' : 'text-subtle')}>{['Service', 'Specialist', 'Time', 'Details'][n - 1]}</span>
                {n < 4 ? <span className="h-px flex-1 bg-line" /> : null}
              </div>
            ))}
          </div>
        ) : null}

        {step === 1 ? (
          <section className="animate-fade-in">
            <h2 className="h2 mb-3">What would you like to book?</h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {services.map((s) => (
                <button key={s.id} onClick={() => { setServiceId(s.id); setStaffId(''); setSlot(null); setStep(2); }}
                  className={cn('group rounded-card border bg-surface p-4 text-left transition-all hover:-translate-y-[1px] hover:shadow-lift', serviceId === s.id ? 'border-primary ring-2 ring-primary/20' : 'border-line')}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[13.5px] font-semibold text-charcoal">{s.name}</p>
                      <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-muted">{s.description}</p>
                    </div>
                    <p className="num shrink-0 text-[13.5px] font-semibold text-charcoal">{money2(s.price, biz.currency)}</p>
                  </div>
                  <div className="mt-3 flex items-center gap-2 text-[11px] text-subtle">
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {s.duration_min} min</span>
                    {s.category ? <span>· {s.category}</span> : null}
                    {s.deposit_required && biz.deposit_pct > 0 ? <span className="rounded-full bg-primary-soft px-2 py-0.5 font-semibold text-primary-ink">{biz.deposit_pct}% deposit</span> : null}
                  </div>
                </button>
              ))}
            </div>
            {services.length === 0 ? <p className="text-[13px] text-muted">No services are bookable right now.</p> : null}
          </section>
        ) : null}

        {step === 2 && service ? (
          <section className="animate-fade-in">
            <button onClick={() => setStep(1)} className="mb-3 flex items-center gap-1 text-[12px] font-medium text-muted hover:text-charcoal"><ArrowLeft className="h-3.5 w-3.5" /> Change service</button>
            <h2 className="h2 mb-1">{service.name}</h2>
            <p className="mb-4 text-[12.5px] text-muted">{service.duration_min} minutes · {money2(service.price, biz.currency)}{deposit > 0 ? ` · ${money2(deposit, biz.currency)} deposit` : ''}</p>
            <h3 className="mb-2 text-[13px] font-semibold text-charcoal">Who would you like?</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              <button onClick={() => { setStaffId(''); setSlot(null); setStep(3); }}
                className="rounded-card border border-line bg-surface p-4 text-left transition-all hover:-translate-y-[1px] hover:shadow-lift">
                <p className="text-[13px] font-semibold text-charcoal">Anyone available</p>
                <p className="mt-0.5 text-[11.5px] text-muted">The first person free at the time you pick.</p>
              </button>
              {eligible.map((s) => (
                <button key={s.id} onClick={() => { setStaffId(s.id); setSlot(null); setStep(3); }}
                  className="flex items-center gap-3 rounded-card border border-line bg-surface p-4 text-left transition-all hover:-translate-y-[1px] hover:shadow-lift">
                  <span className="grid h-9 w-9 place-items-center rounded-full text-[12px] font-semibold text-white" style={{ background: s.color }}>{s.name.split(' ').map((p) => p[0]).slice(0, 2).join('')}</span>
                  <div>
                    <p className="text-[13px] font-semibold text-charcoal">{s.name}</p>
                    <p className="text-[11.5px] text-muted">{s.title ?? 'Specialist'}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {step === 3 && service ? (
          <section className="animate-fade-in">
            <button onClick={() => setStep(2)} className="mb-3 flex items-center gap-1 text-[12px] font-medium text-muted hover:text-charcoal"><ArrowLeft className="h-3.5 w-3.5" /> Change specialist</button>
            <h2 className="h2 mb-3">Pick a time</h2>
            <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
              {Array.from({ length: 14 }).map((_, i) => {
                const key = addDays(todayKey(tz), i);
                return (
                  <button key={key} onClick={() => { setDateKey(key); setSlot(null); }}
                    className={cn('shrink-0 rounded-lg border px-3 py-2 text-[11.5px] font-medium transition-colors', key === dateKey ? 'border-charcoal bg-charcoal text-white' : 'border-line bg-surface text-charcoal hover:border-charcoal/40')}>
                    {dayLabel(key, tz, { weekday: 'short' })}<br />
                    <span className={cn('text-[10.5px]', key === dateKey ? 'text-white/70' : 'text-subtle')}>{dayLabel(key, tz, { month: 'short', day: 'numeric' })}</span>
                  </button>
                );
              })}
            </div>
            {slotsLoading ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{Array.from({ length: 10 }).map((_, i) => <div key={i} className="skeleton h-9" />)}</div>
            ) : byTime.length === 0 ? (
              <div className="rounded-card border border-dashed border-line px-4 py-10 text-center">
                <p className="text-[13px] font-semibold text-charcoal">No times on this day</p>
                <p className="mt-1 text-[12px] text-muted">Try another date — the team may be fully booked or closed.</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {byTime.map(([iso, staffIds]) => (
                  <button key={iso} onClick={() => { setSlot({ slot_start: iso, staff_id: staffId || staffIds[0] }); setStep(4); }}
                    className={cn('rounded-lg border px-2 py-2.5 text-[12.5px] font-semibold transition-colors', slot?.slot_start === iso ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-charcoal hover:border-primary/50 hover:bg-primary-soft/40')}>
                    {timeLabel(iso, tz)}
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {step === 4 && service && slot ? (
          <section className="animate-fade-in">
            <button onClick={() => setStep(3)} className="mb-3 flex items-center gap-1 text-[12px] font-medium text-muted hover:text-charcoal"><ArrowLeft className="h-3.5 w-3.5" /> Change time</button>
            <h2 className="h2 mb-3">Your details</h2>
            <div className="grid gap-4 sm:grid-cols-[1.1fr_1fr]">
              <div className="rounded-card border border-line bg-surface p-4">
                <p className="eyebrow mb-2">Summary</p>
                <p className="text-[13.5px] font-semibold text-charcoal">{service.name}</p>
                <p className="mt-1 text-[12.5px] text-muted">{dayLabel(slot.slot_start, tz, { weekday: 'long', month: 'long', day: 'numeric' })} at {timeLabel(slot.slot_start, tz)}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-muted"><User className="h-3.5 w-3.5" /> {staff.find((s) => s.id === slot.staff_id)?.name ?? 'Anyone available'}</p>
                <div className="mt-3 border-t border-line pt-3 text-[12.5px]">
                  <p className="flex justify-between"><span className="text-muted">Price</span><span className="num font-semibold text-charcoal">{money2(service.price, biz.currency)}</span></p>
                  {deposit > 0 ? <p className="mt-1 flex justify-between"><span className="text-muted">Deposit today</span><span className="num font-semibold text-primary-ink">{money2(deposit, biz.currency)}</span></p> : null}
                </div>
                {deposit > 0 ? <p className="mt-2 text-[11px] leading-relaxed text-subtle">A {biz.deposit_pct}% deposit holds the slot. Free cancellation up to {biz.cancel_window_hours} hours before.</p> : <p className="mt-2 text-[11px] leading-relaxed text-subtle">No deposit needed. Free cancellation up to {biz.cancel_window_hours} hours before.</p>}
              </div>
              <div className="space-y-2.5">
                <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Sara Nabil" aria-label="Your name" /></Field>
                <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" aria-label="Your email" /></Field>
                <Field label="Phone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+20 100 000 0000" aria-label="Your phone" /></Field>
                <Field label="Anything we should know?"><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" aria-label="Notes" /></Field>
                <Button className="w-full" onClick={confirm} disabled={busy || !name.trim()}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Confirm booking <ArrowRight className="h-4 w-4" />
                </Button>
                <p className="text-center text-[10.5px] text-subtle">You will get a reference code. No account needed.</p>
              </div>
            </div>
          </section>
        ) : null}

        {step === 5 && done ? (
          <section className="animate-slide-up text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-mint/60 text-[#1F6B45]"><Check className="h-7 w-7" /></div>
            <h2 className="h1 mt-4">You&apos;re booked</h2>
            <p className="mt-1.5 text-[13px] text-muted">Reference <span className="font-semibold text-charcoal">{done.reference}</span>{done.status === 'pending' ? ' · the studio will confirm shortly' : ''}</p>
            <div className="mx-auto mt-5 max-w-[420px] rounded-card border border-line bg-surface p-5 text-left">
              <p className="text-[14px] font-semibold text-charcoal">{done.service}</p>
              <p className="mt-1 text-[12.5px] text-muted">{dayLabel(done.starts_at, tz, { weekday: 'long', month: 'long', day: 'numeric' })} at {timeLabel(done.starts_at, tz)}</p>
              <p className="mt-0.5 text-[12.5px] text-muted">with {done.staff}</p>
              <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[12.5px]">
                <span className="text-muted">Price</span><span className="num font-semibold">{money2(done.price, done.currency)}</span>
              </div>
              {Number(done.deposit_amount) > 0 ? (
                <div className="mt-1 flex items-center justify-between text-[12.5px]">
                  <span className="text-muted">Deposit</span><span className="num font-semibold text-primary-ink">{money2(done.deposit_amount, done.currency)}</span>
                </div>
              ) : null}
            </div>
            <div className="mt-4 flex justify-center gap-2">
              <Button variant="outline" onClick={downloadIcs}><CalendarPlus className="h-4 w-4" /> Add to calendar</Button>
              <Button onClick={() => { setStep(1); setServiceId(''); setSlot(null); setDone(null); setName(''); setEmail(''); setPhone(''); setNotes(''); }}>Book another</Button>
            </div>
            {biz.address ? <p className="mt-4 text-[11.5px] text-subtle">{biz.address}</p> : null}
          </section>
        ) : null}
      </div>

      <footer className="border-t border-line py-6 text-center text-[11px] text-subtle">
        Powered by <Link href="/pricing/" className="font-semibold text-charcoal hover:underline">BookPilot</Link>
      </footer>
    </div>
  );
}
