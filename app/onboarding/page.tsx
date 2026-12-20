'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useBook } from '@/lib/data/store';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { BrandMark } from '@/components/shell/sidebar';
import { getSupabase } from '@/lib/supabase/client';

const ZONES = ['Africa/Cairo', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Asia/Dubai', 'Asia/Riyadh', 'Asia/Kolkata', 'UTC'];

export default function OnboardingPage() {
  const { me, createBusiness, loading } = useBook();
  const router = useRouter();
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [timezone, setTimezone] = useState('Africa/Cairo');
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');

  useEffect(() => {
    getSupabase().auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ''));
  }, []);

  useEffect(() => {
    if (!loading && me) router.replace('/calendar/');
  }, [loading, me, router]);

  const start = async () => {
    if (!businessName.trim()) { toast.error('Give your business a name'); return; }
    setBusy(true);
    try {
      const ok = await createBusiness(businessName.trim(), ownerName.trim() || email.split('@')[0]);
      if (ok) router.replace('/calendar/');
    } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-[560px] flex-col justify-center px-5 py-12">
      <div className="mb-8 flex items-center gap-2.5">
        <BrandMark size={34} />
        <span className="text-[15px] font-semibold">BookPilot</span>
      </div>
      <p className="eyebrow">One last step</p>
      <h1 className="h1 mt-1.5">Name your business</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        This creates your workspace, your booking page and a first set of services you can edit. Takes about ten seconds.
      </p>

      <div className="mt-6 space-y-3">
        <Field label="Business name"><Input value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Glow Studio" aria-label="Business name" /></Field>
        <Field label="Your name" hint={email ? `Signed in as ${email}` : undefined}><Input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Layla Hassan" aria-label="Your name" /></Field>
        <Field label="Timezone">
          <Select value={timezone} onChange={(e) => setTimezone(e.target.value)} aria-label="Timezone">
            {ZONES.map((z) => <option key={z} value={z}>{z.replace('_', ' ')}</option>)}
          </Select>
        </Field>
        <Button className="w-full" onClick={start} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Create my workspace <ArrowRight className="h-4 w-4" /></Button>
        <p className="text-center text-[11.5px] text-subtle">You can change every one of these later in Settings.</p>
      </div>
    </div>
  );
}
