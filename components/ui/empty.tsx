import * as React from 'react';
import { cn } from '@/lib/utils';

export function Empty({ icon, title, description, action, className }: { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 rounded-card border border-dashed border-line bg-surface/60 px-6 py-14 text-center', className)}>
      {icon ? <div className="grid h-11 w-11 place-items-center rounded-full bg-primary-soft text-primary-ink">{icon}</div> : null}
      <div>
        <p className="text-[14px] font-semibold text-charcoal">{title}</p>
        {description ? <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
