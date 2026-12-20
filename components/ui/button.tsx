'use client';
import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-btn text-[13.5px] font-semibold transition-all duration-micro focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:opacity-45 active:translate-y-[0.5px]',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-white shadow-[0_1px_2px_rgba(118,87,232,0.35)] hover:bg-primary-ink',
        secondary: 'bg-primary-soft text-primary-ink hover:bg-lavender/70',
        outline: 'border border-line bg-surface text-charcoal hover:bg-canvas',
        ghost: 'text-charcoal hover:bg-canvas',
        danger: 'bg-[#B4432F] text-white hover:bg-[#9c3927]',
        dark: 'bg-charcoal text-white hover:bg-black',
        link: 'text-primary-ink underline-offset-4 hover:underline px-0 h-auto',
      },
      size: {
        sm: 'h-9 px-3 text-[12.5px]',
        md: 'h-[42px] px-4',
        lg: 'h-[46px] px-5',
        icon: 'h-[42px] w-[42px]',
        iconSm: 'h-9 w-9',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...props }, ref) => {
  const Comp: any = asChild ? Slot : 'button';
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});
Button.displayName = 'Button';
export { buttonVariants };
