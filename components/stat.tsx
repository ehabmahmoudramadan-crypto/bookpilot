'use client';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Stat({ label, value, sub, delta, tone = 'default', icon }: { label: string; value: string; sub?: string; delta?: number; tone?: 'default' | 'primary' | 'mint'; icon?: React.ReactNode }) {
  return (
    <div className={cn('card card-pad animate-slide-up', tone === 'primary' && 'bg-gradient-to-br from-primary-soft/80 to-surface', tone === 'mint' && 'bg-gradient-to-br from-mint/40 to-surface')}>
      <div className="flex items-start justify-between">
        <p className="eyebrow">{label}</p>
        {icon ? <span className="text-subtle">{icon}</span> : null}
      </div>
      <p className="num mt-2.5 text-[26px] font-semibold leading-none tracking-[-0.02em] text-charcoal">{value}</p>
      <div className="mt-2 flex items-center gap-1.5">
        {typeof delta === 'number' ? (
          <span className={cn('inline-flex items-center gap-0.5 text-[11.5px] font-semibold', delta >= 0 ? 'text-[#2F7D57]' : 'text-[#A33A25]')}>
            {delta >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
            {Math.abs(delta)}%
          </span>
        ) : null}
        {sub ? <span className="text-[11.5px] text-subtle">{sub}</span> : null}
      </div>
    </div>
  );
}
