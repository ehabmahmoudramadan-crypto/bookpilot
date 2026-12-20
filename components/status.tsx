import { Badge } from '@/components/ui/badge';
import type { BookingStatus } from '@/lib/types';

const MAP: Record<BookingStatus, { label: string; tone: any }> = {
  pending: { label: 'Pending', tone: 'amber' },
  confirmed: { label: 'Confirmed', tone: 'primary' },
  completed: { label: 'Completed', tone: 'mint' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  no_show: { label: 'No-show', tone: 'rose' },
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const m = MAP[status] ?? MAP.confirmed;
  return <Badge tone={m.tone}>{m.label}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; tone: any }> = {
    paid: { label: 'Paid', tone: 'mint' },
    due: { label: 'Due', tone: 'amber' },
    refunded: { label: 'Refunded', tone: 'neutral' },
  };
  const m = map[status] ?? map.due;
  return <Badge tone={m.tone}>{m.label}</Badge>;
}

export function RoleBadge({ role }: { role: string }) {
  const map: Record<string, { label: string; tone: any }> = {
    owner: { label: 'Owner', tone: 'ink' },
    manager: { label: 'Manager', tone: 'primary' },
    staff: { label: 'Staff', tone: 'neutral' },
  };
  const m = map[role] ?? map.staff;
  return <Badge tone={m.tone}>{m.label}</Badge>;
}
