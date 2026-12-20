'use client';
import { DataProvider } from '@/lib/data/store';
import { Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <DataProvider>
      <TooltipProvider delayDuration={200}>
        {children}
        <Toaster position="bottom-right" toastOptions={{ style: { borderRadius: '12px', border: '1px solid var(--line)', fontFamily: 'inherit', fontSize: '13px' } }} />
      </TooltipProvider>
    </DataProvider>
  );
}
