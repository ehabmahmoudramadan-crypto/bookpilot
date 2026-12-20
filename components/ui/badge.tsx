import * as React from 'react';
import { cn } from '@/lib/utils';

const tones: Record<string, string> = {
  neutral: 'bg-[#F1EFEA] text-[#5C5A55] border-[#E5E2DB]',
  primary: 'bg-primary-soft text-primary-ink border-lavender',
  mint: 'bg-mint/55 text-[#1F6B45] border-[#A9D9BE]',
  amber: 'bg-[#FBEED2] text-[#8A5B12] border-[#F0DCB2]',
  rose: 'bg-[#FBE4DF] text-[#A33A25] border-[#F3CEC5]',
  ink: 'bg-charcoal text-white border-charcoal',
  outline: 'bg-transparent text-muted border-line',
};

export function Badge({ tone = 'neutral', className, children, dot, ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof tones; dot?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-[3px] text-[11.5px] font-semibold whitespace-nowrap', tones[tone] ?? tones.neutral, className)} {...props}>
      {dot ? <span className="h-1.5 w-1.5 rounded-full" style={{ background: dot }} /> : null}
      {children}
    </span>
  );
}
