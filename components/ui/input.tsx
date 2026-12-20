'use client';
import * as React from 'react';
import { cn } from '@/lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'h-[44px] w-full rounded-btn border border-line bg-surface px-3.5 text-[13.5px] text-charcoal placeholder:text-subtle transition-all duration-micro focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn('w-full rounded-btn border border-line bg-surface px-3.5 py-2.5 text-[13.5px] leading-relaxed text-charcoal placeholder:text-subtle transition-all duration-micro focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/15', className)}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'h-[44px] w-full appearance-none rounded-btn border border-line bg-surface bg-[url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'12\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%236F6D68\' stroke-width=\'2.4\'%3E%3Cpath d=\'m6 9 6 6 6-6\'/%3E%3C/svg%3E")] bg-[right_14px_center] bg-no-repeat px-3.5 pr-9 text-[13.5px] text-charcoal transition-all duration-micro focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/15',
      className,
    )}
    {...props}
  />
));
Select.displayName = 'Select';

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('mb-1.5 block text-[12px] font-semibold text-charcoal', className)} {...props} />;
}
export function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <Label>{label}</Label>
      {children}
      {hint ? <p className="mt-1 text-[11.5px] text-subtle">{hint}</p> : null}
    </div>
  );
}
