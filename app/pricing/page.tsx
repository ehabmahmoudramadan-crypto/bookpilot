'use client';
import Link from 'next/link';
import { ArrowRight, Check, Minus, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const TIERS = [
  {
    id: 'solo',
    name: 'Solo',
    price: 19,
    tagline: 'One chair, one calendar.',
    features: ['1 staff member', 'Up to 5 services', 'Public booking page', 'Deposits', 'Customer records', 'Email support'],
    missing: ['No-show fees', 'Utilisation reports', 'Team roles'],
  },
  {
    id: 'studio',
    name: 'Studio',
    price: 49,
    tagline: 'A small team that books online.',
    featured: true,
    features: ['Up to 8 staff', 'Unlimited services', 'Public booking page with your branding', 'Deposits and no-show fees', 'Utilisation and revenue reports', 'Staff hours and time off', 'Team roles (owner, manager, staff)', 'Priority email support'],
    missing: ['Multiple locations'],
  },
  {
    id: 'growth',
    name: 'Growth',
    price: 99,
    tagline: 'Several rooms, several chairs.',
    features: ['Up to 25 staff', 'Multiple locations', 'Everything in Studio', 'Custom booking rules per location', 'Quarterly revenue review', 'Onboarding call and data import'],
    missing: [],
  },
];

const FAQ = [
  { q: 'Do my customers need an account?', a: 'No. They open your booking link, pick a service, a person and a time, and leave a name. The booking lands on your calendar straight away.' },
  { q: 'How do deposits work?', a: 'Set a percentage in Settings. Bookings for services that need a deposit show the amount before the customer confirms, and the deposit is tracked against the booking until it is paid or refunded.' },
  { q: 'What happens when someone does not show up?', a: 'Mark the booking as a no-show in one click. BookPilot records the no-show fee you configured and keeps the customer\u2019s history honest.' },
  { q: 'Can I keep my prices and services?', a: 'Everything is yours to edit: services, durations, prices, staff hours and the words on your booking page. On Growth we import your existing customer list.' },
  { q: 'Is my data separate from other businesses?', a: 'Yes. Every row belongs to one business and the database enforces it, so an account can only ever read its own bookings, customers and reports.' },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[980px] items-center justify-between px-5 py-4">
          <Link href="/" className="flex items-center gap-2 text-[14px] font-semibold text-charcoal">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-charcoal text-white"><Sparkles className="h-3.5 w-3.5" /></span>
            BookPilot
          </Link>
          <nav className="flex items-center gap-4 text-[12.5px]">
            <Link href="/pilot/" className="text-muted hover:text-charcoal">Pilot program</Link>
            <Link href="/book/?b=glow-studio" className="text-muted hover:text-charcoal">See a booking page</Link>
            <Button size="sm" asChild><Link href="/login/">Sign in</Link></Button>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-[980px] px-5 py-14 text-center">
        <p className="eyebrow">Pricing</p>
        <h1 className="mx-auto mt-2 max-w-[620px] text-[34px] font-semibold leading-[1.12] tracking-[-0.03em] text-charcoal">
          Priced per business, not per booking.
        </h1>
        <p className="mx-auto mt-3 max-w-[520px] text-[14px] leading-relaxed text-muted">
          Every plan includes the public booking page, deposits and customer records. Start free for 14 days, no card.
        </p>
      </section>

      <section className="mx-auto grid max-w-[980px] gap-4 px-5 pb-6 md:grid-cols-3">
        {TIERS.map((t) => (
          <div key={t.id} className={cn('relative flex flex-col rounded-card border bg-surface p-6 shadow-card', t.featured ? 'border-primary ring-1 ring-primary/20' : 'border-line')}>
            {t.featured ? <span className="absolute -top-2.5 left-6 rounded-full bg-primary px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-white">Most picked</span> : null}
            <p className="text-[14px] font-semibold text-charcoal">{t.name}</p>
            <p className="mt-0.5 text-[12px] text-muted">{t.tagline}</p>
            <p className="mt-4 flex items-baseline gap-1">
              <span className="num text-[30px] font-semibold tracking-[-0.02em] text-charcoal">${t.price}</span>
              <span className="text-[12px] text-muted">/month</span>
            </p>
            <ul className="mt-4 flex-1 space-y-1.5">
              {t.features.map((f) => (
                <li key={f} className="flex items-start gap-1.5 text-[12.5px] text-charcoal"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2F7D57]" /> {f}</li>
              ))}
              {t.missing.map((f) => (
                <li key={f} className="flex items-start gap-1.5 text-[12.5px] text-subtle"><Minus className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {f}</li>
              ))}
            </ul>
            <Button className="mt-5 w-full" variant={t.featured ? 'primary' : 'outline'} asChild>
              <Link href="/pilot/">Start the pilot <ArrowRight className="h-3.5 w-3.5" /></Link>
            </Button>
          </div>
        ))}
      </section>

      <section className="mx-auto max-w-[980px] px-5 py-10">
        <div className="rounded-card border border-line bg-surface p-6">
          <h2 className="h2">Questions people ask first</h2>
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            {FAQ.map((f) => (
              <div key={f.q}>
                <p className="text-[13px] font-semibold text-charcoal">{f.q}</p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{f.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[980px] px-5 pb-16">
        <div className="rounded-card bg-charcoal p-8 text-center text-white">
          <h2 className="text-[24px] font-semibold tracking-[-0.02em]">Try it on your own bookings</h2>
          <p className="mx-auto mt-2 max-w-[460px] text-[13px] leading-relaxed text-white/70">The demo workspace is the Glow Studio book: 4 staff, 6 services, months of history. Poke at anything.</p>
          <div className="mt-5 flex justify-center gap-2">
            <Button variant="secondary" asChild><Link href="/login/">Open the demo</Link></Button>
            <Button variant="outline" className="border-white/20 bg-transparent text-white hover:bg-white/10" asChild><Link href="/book/?b=glow-studio">Book as a customer</Link></Button>
          </div>
        </div>
      </section>
    </div>
  );
}
