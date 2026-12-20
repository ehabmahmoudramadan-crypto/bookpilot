'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useBook } from '@/lib/data/store';
import { SidebarBrand, SidebarFooter, SidebarNav } from './sidebar';
import { Topbar } from './topbar';
import { NewBookingDialog } from '@/components/booking-dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { me, loading, error, noWorkspace, email, signOut } = useBook();
  const router = useRouter();
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [newBooking, setNewBooking] = useState(false);

  useEffect(() => {
    if (!loading && !me) router.replace('/login/');
  }, [loading, me, router]);

  useEffect(() => { setDrawer(false); }, [pathname]);

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas">
        <div className="flex">
          <div className="hidden h-screen w-[252px] border-r border-line bg-surface p-5 lg:block">
            <div className="skeleton h-9 w-40" />
            <div className="mt-10 space-y-3">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-8 w-full" />)}</div>
          </div>
          <div className="flex-1 p-7">
            <div className="skeleton h-10 w-64" />
            <div className="mt-6 grid gap-4 md:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-28" />)}</div>
            <div className="mt-4 skeleton h-72" />
          </div>
        </div>
      </div>
    );
  }

  if (noWorkspace) {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas px-5">
        <div className="w-full max-w-[440px] rounded-card border border-line bg-surface p-7 shadow-card">
          <p className="eyebrow">No workspace on this account</p>
          <h1 className="h1 mt-1.5">This account has no BookPilot workspace</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            You are signed in as <span className="font-semibold text-charcoal">{email ?? 'this account'}</span>, which belongs to another product on this domain. BookPilot keeps its own session, so this is either an account from a different app or a BookPilot login that has not finished setup.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild><a href={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/onboarding/`}>Create a workspace</a></Button>
            <Button variant="outline" onClick={signOut}>Sign out</Button>
          </div>
          <p className="mt-4 text-[11.5px] leading-relaxed text-subtle">Creating a workspace is free and takes ten seconds. Signing out returns you to the BookPilot sign-in screen.</p>
        </div>
      </div>
    );
  }

  if (!me) {
    return <div className="grid min-h-screen place-items-center bg-canvas"><div className="h-2 w-56 rounded-full skeleton" /></div>;
  }

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[252px] flex-col border-r border-line bg-surface lg:flex">
        <SidebarBrand />
        <SidebarNav />
        <SidebarFooter />
      </aside>

      <div className={cn('fixed inset-0 z-50 lg:hidden', drawer ? 'pointer-events-auto' : 'pointer-events-none')}>
        <div className={cn('absolute inset-0 bg-charcoal/25 backdrop-blur-[1px] transition-opacity duration-200', drawer ? 'opacity-100' : 'opacity-0')} onClick={() => setDrawer(false)} />
        <aside className={cn('absolute inset-y-0 left-0 flex w-[268px] flex-col border-r border-line bg-surface transition-transform duration-300', drawer ? 'translate-x-0' : '-translate-x-full')}>
          <SidebarBrand />
          <SidebarNav onNavigate={() => setDrawer(false)} />
          <SidebarFooter />
        </aside>
      </div>

      <div className="lg:pl-[252px]">
        <Topbar onMenu={() => setDrawer(true)} onNewBooking={() => setNewBooking(true)} />
        <main className="px-4 py-6 md:px-7 md:py-7">
          {error ? <div className="mb-4 rounded-xl border border-[#F3CEC5] bg-[#FBE4DF] px-4 py-3 text-[12.5px] text-[#A33A25]">{error}</div> : null}
          {children}
        </main>
      </div>

      <NewBookingDialog open={newBooking} onOpenChange={setNewBooking} />
    </div>
  );
}
