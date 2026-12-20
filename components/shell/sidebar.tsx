'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { NAV, BOTTOM } from './nav';
import { useBook } from '@/lib/data/store';
import { CalendarCheck2, ExternalLink } from 'lucide-react';
import { publicUrl } from '@/lib/booking';

export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <div className="grid place-items-center rounded-[11px] text-white shadow-[0_1px_2px_rgba(36,36,36,0.2)]" style={{ background: 'var(--charcoal)', width: size, height: size }}>
      <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M8 3v4M16 3v4M3 11h18" />
        <path d="M12 14.5 13.4 17l2.6.4-1.9 1.9.4 2.7-2.5-1.4" strokeWidth="1.7" />
      </svg>
    </div>
  );
}

export function SidebarBrand() {
  const { business } = useBook();
  return (
    <div className="flex h-[68px] items-center gap-2.5 px-5">
      <BrandMark />
      <div className="leading-tight">
        <p className="text-[14.5px] font-semibold tracking-[-0.015em] text-charcoal">BookPilot</p>
        <p className="max-w-[150px] truncate text-[10.5px] font-medium text-subtle">{business?.name ?? 'Loading workspace'}</p>
      </div>
    </div>
  );
}

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex-1 overflow-y-auto px-3 pb-4">
      {NAV.map((group) => (
        <div key={group.label} className="mb-5">
          <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-subtle">{group.label}</p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={`${item.href}/`}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'group flex h-[38px] items-center gap-2.5 rounded-[10px] px-2.5 text-[13px] font-medium transition-all duration-micro',
                      active ? 'bg-primary-soft text-primary-ink' : 'text-[#5C5A55] hover:bg-canvas hover:text-charcoal',
                    )}
                  >
                    <Icon className={cn('h-[17px] w-[17px] transition-colors', active ? 'text-primary' : 'text-subtle group-hover:text-charcoal')} strokeWidth={1.9} />
                    {item.label}
                    {active ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" /> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function SidebarFooter() {
  const pathname = usePathname();
  const { business } = useBook();
  const active = pathname.startsWith(BOTTOM.href);
  const Icon = BOTTOM.icon;
  const url = publicUrl(business);
  return (
    <div className="border-t border-line p-3">
      <Link href={`${BOTTOM.href}/`} className={cn('flex h-[38px] items-center gap-2.5 rounded-[10px] px-2.5 text-[13px] font-medium transition-colors', active ? 'bg-primary-soft text-primary-ink' : 'text-[#5C5A55] hover:bg-canvas')}>
        <Icon className="h-[17px] w-[17px]" strokeWidth={1.9} /> Settings
      </Link>
      <a
        href={url || '#'}
        target="_blank"
        rel="noreferrer"
        className="mt-2 block rounded-[12px] bg-gradient-to-br from-lavender/60 to-mint/50 p-3 transition-transform duration-micro hover:-translate-y-[1px]"
      >
        <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-charcoal"><CalendarCheck2 className="h-3.5 w-3.5 text-primary" /> Public booking page</p>
        <p className="mt-1 flex items-center gap-1 text-[11px] leading-snug text-[#5C5A55]">Open the page your customers book on <ExternalLink className="h-3 w-3" /></p>
      </a>
    </div>
  );
}
