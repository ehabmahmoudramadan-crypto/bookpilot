'use client';
import * as React from 'react';
import { cn, initials } from '@/lib/utils';

export function Avatar({ name, color, size = 32, className }: { name?: string | null; color?: string | null; size?: number; className?: string }) {
  return (
    <span
      className={cn('inline-grid shrink-0 place-items-center rounded-full font-semibold text-white ring-2 ring-white/60', className)}
      style={{ width: size, height: size, background: color || '#7657E8', fontSize: Math.round(size * 0.36) }}
      title={name ?? undefined}
    >
      {initials(name)}
    </span>
  );
}
export function AvatarStack({ people, max = 3 }: { people: { id: string; full_name: string; avatar_color: string | null }[]; max?: number }) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <span className="flex items-center -space-x-2">
      {shown.map((p) => <Avatar key={p.id} name={p.full_name} color={p.avatar_color} size={26} />)}
      {rest > 0 ? <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-[#EFEDE7] text-[10.5px] font-semibold text-muted ring-2 ring-white">+{rest}</span> : null}
    </span>
  );
}
