'use client';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export function Progress({ value, className, tone = 'primary', height = 6, animate = true }: { value: number; className?: string; tone?: 'primary' | 'mint' | 'ink'; height?: number; animate?: boolean }) {
  const colors = { primary: 'var(--primary)', mint: '#3E9C6B', ink: 'var(--charcoal)' };
  return (
    <div className={cn('w-full overflow-hidden rounded-full bg-[#EFEDE7]', className)} style={{ height }}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: colors[tone] }}
        initial={animate ? { width: 0 } : false}
        animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}
export function Ring({ value, size = 44, stroke = 4, color = 'var(--primary)' }: { value: number; size?: number; stroke?: number; color?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EFEDE7" strokeWidth={stroke} />
      <motion.circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={c}
        initial={{ strokeDashoffset: c }}
        animate={{ strokeDashoffset: c - (Math.min(100, Math.max(0, value)) / 100) * c }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      />
    </svg>
  );
}
