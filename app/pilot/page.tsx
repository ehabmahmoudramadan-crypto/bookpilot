'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, CalendarCheck2, Check, Clock, CreditCard, Mail, Sparkles, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';

const STEPS = [
  { title: 'Day 0 — setup call (30 min)', body: 'We import your services, staff, opening hours and customer list. You get your booking link before the call ends.' },
  { title: 'Day 1 — live', body: 'Put the link in your Instagram bio, WhatsApp auto-reply and Google profile. Bookings start arriving on the calendar.' },
  { title: 'Week 1 — check-in', body: 'We look at the first week of data together: utilisation, no-shows, the services that fill fastest.' },
  { title: 'Day 14 — decide', body: 'Keep it on Studio, move up if you need more staff or locations, or walk away. No card was ever taken.' },
];

export default function PilotPage() {
  const [name, setName] = useState('');
  const [business, setBusiness] = useState('');
  const [email, setEmail] = useState('');
  const [seats, setSeats] = useState('');

  const mailto = () => {
    const subject = encodeURIComponent(`BookPilot pilot — ${business || 'my business'}`);
    const body = encodeURIComponent(`Name: ${name}\nBusiness: ${business}\nEmail: ${email}\nStaff who take bookings: ${seats}\n\nI would like to try BookPilot for 14 days.`);
    return `mailto:hello@bookpilot.app?subject=${subject}&body=${body}`;
  };

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[980px] items-center justify-between px-5 py-4">
          <Link href="/" className="flex items-center gap-2 text-[14px] font-semibold text-charcoal">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-charcoal text-white"><Sparkles className="h-3.5 w-3.5" /></span>
            BookPilot
          </Link>
          <nav className="flex items-center gap-4 text-[12.5px]">
            <Link href="/pricing/" className="text-muted hover:text-charcoal">Pricing</Link>
            <Link href="/book/?b=glow-studio" className="text-muted hover:text-charcoal">See a booking page</Link>
            <Button size="sm" asChild><Link href="/login/">Sign in</Link></Button>
          </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-[980px] gap-10 px-5 py-14 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="eyebrow">Pilot program</p>
          <h1 className="mt-2 max-w-[520px] text-[34px] font-semibold leading-[1.12] tracking-[-0.03em] text-charcoal">
            Two weeks of your real bookings, set up for you.
          </h1>
          <p className="mt-3 max-w-[480px] text-[14px] leading-relaxed text-muted">
            We are taking on a handful of studios, clinics and salons for the first pilot. You keep your prices and your rules; we do the setup and watch the first week with you.
          </p>

          <ul className="mt-6 space-y-2.5">
            {[
              { icon: CalendarCheck2, text: 'Your booking page live on day one, with your services and hours' },
              { icon: Users, text: 'Staff hours, time off and roles configured for your team' },
              { icon: CreditCard, text: 'Deposits and no-show rules matched to how you already work' },
              { icon: Clock, text: 'A 30-minute setup call, then a week-one review of the numbers' },
            ].map((x) => (
              <li key={x.text} className="flex items-start gap-2.5 text-[13px] text-charcoal"><x.icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {x.text}</li>
            ))}
          </ul>

          <div className="mt-7 rounded-card border border-line bg-surface p-4">
            <p className="text-[12.5px] font-semibold text-charcoal">What it costs</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">Nothing for 14 days, no card. After that it is $49/month on Studio, cancel whenever.</p>
          </div>

          <div className="mt-7 space-y-4">
            {STEPS.map((s, i) => (
              <div key={s.title} className="flex gap-3">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-charcoal text-[11px] font-semibold text-white">{i + 1}</span>
                <div>
                  <p className="text-[13px] font-semibold text-charcoal">{s.title}</p>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{s.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:pt-12">
          <div className="rounded-card border border-line bg-surface p-6 shadow-card">
            <h2 className="h2">Ask for a pilot spot</h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">Tell us who you are and we will reply with two times for the setup call.</p>
            <div className="mt-4 space-y-2.5">
              <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Layla Hassan" aria-label="Your name" /></Field>
              <Field label="Business"><Input value={business} onChange={(e) => setBusiness(e.target.value)} placeholder="Glow Studio" aria-label="Business" /></Field>
              <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@studio.com" aria-label="Email" /></Field>
              <Field label="Staff who take bookings"><Input value={seats} onChange={(e) => setSeats(e.target.value)} placeholder="4" aria-label="Staff count" /></Field>
              <Button className="w-full" asChild>
                <a href={mailto()} onClick={() => toast.success('Opening your email app — send it and we will reply within a day')}>
                  <Mail className="h-4 w-4" /> Request a spot <ArrowRight className="h-4 w-4" />
                </a>
              </Button>
              <p className="text-center text-[11px] text-subtle">Opens your mail app with the details filled in.</p>
            </div>
          </div>

          <div className="mt-4 rounded-card border border-line bg-surface p-5">
            <p className="text-[12.5px] font-semibold text-charcoal">Good fit</p>
            <ul className="mt-2 space-y-1.5">
              {['1–8 people taking appointments', 'Services with a fixed length and price', 'Bookings today taken by phone, DM or WhatsApp', 'You want deposits to cut no-shows'].map((t) => (
                <li key={t} className="flex items-start gap-1.5 text-[12px] text-muted"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2F7D57]" /> {t}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <footer className="border-t border-line py-6 text-center text-[11px] text-subtle">
        <Link href="/pricing/" className="font-medium text-charcoal hover:underline">Pricing</Link> · <Link href="/login/" className="font-medium text-charcoal hover:underline">Sign in</Link>
      </footer>
    </div>
  );
}
