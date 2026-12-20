'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Bell, Menu, Plus, LogOut, User, Command, CalendarDays, Contact, Scissors } from 'lucide-react';
import { useBook } from '@/lib/data/store';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Dropdown, DropdownContent, DropdownItem, DropdownLabel, DropdownSeparator, DropdownTrigger } from '@/components/ui/dropdown';
import { relative } from '@/lib/utils';
import { dayLabel } from '@/lib/booking';

export function Topbar({ onMenu, onNewBooking }: { onMenu: () => void; onNewBooking?: () => void }) {
  const { me, db, business, signOut } = useBook();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const tz = business?.timezone ?? 'Africa/Cairo';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); (document.getElementById('global-search') as HTMLInputElement)?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    const hits: { kind: string; label: string; sub: string; href: string; icon: any }[] = [];
    db.customers.filter((c) => `${c.name} ${c.email ?? ''} ${c.phone ?? ''}`.toLowerCase().includes(term)).slice(0, 4).forEach((c) =>
      hits.push({ kind: 'Customer', label: c.name, sub: c.email ?? c.phone ?? '', href: `/customers/?c=${c.id}`, icon: Contact }));
    db.bookings
      .filter((b) => {
        const cust = db.customers.find((c) => c.id === b.customer_id);
        return `${b.reference} ${cust?.name ?? ''}`.toLowerCase().includes(term);
      })
      .slice(0, 4)
      .forEach((b) => {
        const cust = db.customers.find((c) => c.id === b.customer_id);
        hits.push({ kind: 'Booking', label: `${b.reference} · ${cust?.name ?? 'Guest'}`, sub: dayLabel(b.starts_at, tz), href: `/appointments/?b=${b.id}`, icon: CalendarDays });
      });
    db.services.filter((s) => s.name.toLowerCase().includes(term)).slice(0, 3).forEach((s) =>
      hits.push({ kind: 'Service', label: s.name, sub: `${s.duration_min} min`, href: `/services/?s=${s.id}`, icon: Scissors }));
    return hits;
  }, [q, db, tz]);

  const recent = db.activity.slice(0, 5);

  return (
    <header className="sticky top-0 z-30 flex h-[68px] items-center gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur-md md:px-7">
      <button onClick={onMenu} className="grid h-9 w-9 place-items-center rounded-[10px] text-charcoal hover:bg-white lg:hidden" aria-label="Open menu">
        <Menu className="h-[18px] w-[18px]" />
      </button>

      <div className="relative max-w-[420px] flex-1" ref={boxRef}>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
        <input
          id="global-search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search customers, bookings, services"
          className="h-[40px] w-full rounded-[11px] border border-line bg-surface pl-9 pr-16 text-[13px] text-charcoal placeholder:text-subtle transition-all duration-micro focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/15"
        />
        <span className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 items-center gap-1 rounded-md border border-line bg-canvas px-1.5 py-0.5 text-[10.5px] font-medium text-subtle sm:flex">
          <Command className="h-2.5 w-2.5" />K
        </span>
        {open && q.trim() ? (
          <div className="absolute left-0 right-0 top-[46px] z-40 overflow-hidden rounded-xl border border-line bg-surface p-1.5 shadow-lift animate-fade-in">
            {results.length === 0 ? (
              <p className="px-3 py-3 text-[12.5px] text-muted">No matches for &quot;{q}&quot;.</p>
            ) : (
              results.map((r) => (
                <button
                  key={`${r.kind}-${r.label}`}
                  onClick={() => { setOpen(false); setQ(''); router.push(r.href); }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-canvas"
                >
                  <r.icon className="h-4 w-4 text-subtle" />
                  <span className="flex-1 truncate text-[13px] font-medium text-charcoal">{r.label}</span>
                  <span className="text-[11px] text-subtle">{r.sub || r.kind}</span>
                </button>
              ))
            )}
          </div>
        ) : null}
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <Button size="sm" className="hidden sm:inline-flex" onClick={onNewBooking}><Plus className="h-4 w-4" /> New booking</Button>

        <Dropdown>
          <DropdownTrigger asChild>
            <button className="relative grid h-9 w-9 place-items-center rounded-[10px] text-[#5C5A55] transition-colors hover:bg-white" aria-label="Notifications">
              <Bell className="h-[18px] w-[18px]" />
              {recent.length ? <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-primary ring-2 ring-canvas" /> : null}
            </button>
          </DropdownTrigger>
          <DropdownContent align="end" className="w-[320px]">
            <DropdownLabel>Latest activity</DropdownLabel>
            {recent.length === 0 ? <p className="px-2.5 py-3 text-[12.5px] text-muted">Nothing yet.</p> : recent.map((a) => (
              <div key={a.id} className="px-2.5 py-2">
                <p className="text-[12.5px] leading-snug text-charcoal">{a.body}</p>
                <p className="mt-0.5 text-[11px] text-subtle">{relative(a.created_at)}</p>
              </div>
            ))}
          </DropdownContent>
        </Dropdown>

        <Dropdown>
          <DropdownTrigger asChild>
            <button className="ml-1 flex items-center gap-2 rounded-full p-0.5 pr-2 transition-colors hover:bg-white" aria-label="Account">
              <Avatar name={me?.name} color={me?.color} size={32} />
              <span className="hidden text-[12.5px] font-semibold text-charcoal md:block">{me?.name?.split(' ')[0]}</span>
            </button>
          </DropdownTrigger>
          <DropdownContent align="end">
            <DropdownLabel>{me?.email} · {me?.role}</DropdownLabel>
            <DropdownItem onClick={() => router.push('/settings/')}><User className="h-4 w-4" /> Business &amp; booking policy</DropdownItem>
            <DropdownSeparator />
            <DropdownItem onClick={signOut}><LogOut className="h-4 w-4" /> Sign out</DropdownItem>
          </DropdownContent>
        </Dropdown>
      </div>
    </header>
  );
}
