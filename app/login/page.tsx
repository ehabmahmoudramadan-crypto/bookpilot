'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CalendarCheck2, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { getSupabase, supabaseConfigured } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { BrandMark } from '@/components/shell/sidebar';

const DEMO_EMAIL = process.env.NEXT_PUBLIC_DEMO_EMAIL || 'demo@bookpilot.app';
const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD || 'BookPilot2026!';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const signIn = async (e?: React.FormEvent, creds?: { email: string; password: string }) => {
    e?.preventDefault();
    if (!supabaseConfigured) { toast.error('Supabase keys are missing from this build'); return; }
    const sb = getSupabase();
    const mail = creds?.email ?? email;
    const pass = creds?.password ?? password;
    setBusy(true);
    setNotice(null);
    try {
      const { error } = await sb.auth.signInWithPassword({ email: mail, password: pass });
      if (error) { toast.error(error.message); return; }
      window.location.assign(`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/calendar/`);
    } finally { setBusy(false); }
  };

  const signUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !businessName.trim()) { toast.error('Your name and the business name are required'); return; }
    setBusy(true);
    try {
      const sb = getSupabase();
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name } } });
      if (error) { toast.error(error.message); return; }
      if (data.session) {
        const { error: rpcError } = await sb.rpc('bp_create_business', { p_name: businessName.trim(), p_owner: name.trim() });
        if (rpcError) { toast.error(rpcError.message); return; }
        window.location.assign(`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/calendar/`);
      } else {
        setNotice(`Check ${email} for the confirmation link, then sign in. Your workspace "${businessName}" is created on first sign-in.`);
        setMode('signin');
      }
    } finally { setBusy(false); }
  };

  const forgot = async () => {
    if (!email) { toast.error('Type your email first'); return; }
    const sb = getSupabase();
    const redirectTo = `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ''}/login/`;
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
    toast[error ? 'error' : 'success'](error ? error.message : 'Reset link sent');
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-charcoal p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full bg-primary/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-[380px] w-[380px] rounded-full bg-mint/25 blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-2.5">
            <BrandMark size={38} />
            <span className="text-[16px] font-semibold tracking-[-0.01em]">BookPilot</span>
          </div>
          <h1 className="mt-16 max-w-[440px] text-[38px] font-semibold leading-[1.1] tracking-[-0.03em]">
            Your calendar, booked while you sleep.
          </h1>
          <p className="mt-4 max-w-[400px] text-[14px] leading-relaxed text-white/70">
            Services with real durations and prices, staff hours that hold, deposits that cut no-shows, and a public booking page your customers can use without an account.
          </p>
          <ul className="mt-8 space-y-3 text-[13px] text-white/80">
            {[
              'A week view you can drag to rearrange',
              'Online bookings land on the calendar instantly',
              'Deposits and no-show fees tracked per booking',
              'Utilisation and revenue reports that match the calendar',
            ].map((t) => (
              <li key={t} className="flex items-start gap-2.5"><CalendarCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-mint" /> {t}</li>
            ))}
          </ul>
        </div>
        <div className="relative rounded-card border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
          <p className="text-[12px] leading-relaxed text-white/70">
            Demo workspace: <span className="font-semibold text-white">Glow Studio</span> — 4 staff, 6 services, 400+ bookings of history.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <BrandMark size={34} />
            <span className="text-[15px] font-semibold">BookPilot</span>
          </div>
          <h2 className="h1">{mode === 'signin' ? 'Welcome back' : 'Start your workspace'}</h2>
          <p className="mt-1.5 text-[13px] text-muted">
            {mode === 'signin' ? 'Sign in to the calendar, or open the demo workspace.' : 'One form and your booking page is live.'}
          </p>

          {notice ? <div className="mt-4 rounded-lg border border-[#A9D9BE] bg-mint/30 px-3 py-2 text-[12px] text-[#1F6B45]">{notice}</div> : null}

          <form className="mt-6 space-y-3" onSubmit={mode === 'signin' ? (e) => signIn(e) : signUp}>
            {mode === 'signup' ? (
              <>
                <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Layla Hassan" aria-label="Your name" autoComplete="name" /></Field>
                <Field label="Business name"><Input value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Glow Studio" aria-label="Business name" /></Field>
              </>
            ) : null}
            <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@studio.com" aria-label="Email" autoComplete="email" required /></Field>
            <Field label="Password"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" aria-label="Password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required minLength={6} /></Field>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {mode === 'signin' ? 'Sign in' : 'Create workspace'}
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-wider text-subtle">
            <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
          </div>

          <Button variant="outline" className="w-full" onClick={() => signIn(undefined, { email: DEMO_EMAIL, password: DEMO_PASSWORD })} disabled={busy}>
            <Sparkles className="h-4 w-4" /> Explore the live demo
          </Button>
          <p className="mt-2 text-center text-[11px] text-subtle">Glow Studio · owner account · read and write</p>

          <div className="mt-6 flex items-center justify-between text-[12px]">
            <button onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')} className="font-semibold text-primary-ink hover:underline">
              {mode === 'signin' ? 'Create an account' : 'I already have one'}
            </button>
            {mode === 'signin' ? <button onClick={forgot} className="text-muted hover:text-charcoal">Forgot password?</button> : null}
          </div>

          <p className="mt-8 text-center text-[11.5px] text-subtle">
            <Link href="/pricing/" className="hover:text-charcoal">Pricing</Link> · <Link href="/pilot/" className="hover:text-charcoal">Pilot program</Link> · <Link href="/book/?b=glow-studio" className="hover:text-charcoal">See a booking page <ArrowRight className="inline h-3 w-3" /></Link>
          </p>
        </div>
      </div>
    </div>
  );
}
