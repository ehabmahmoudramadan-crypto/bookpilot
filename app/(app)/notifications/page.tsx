'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Bell, CalendarClock, Check, Clock, CreditCard, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { useBook, useDerived } from '@/lib/data/store';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { dayLabel, isLive, timeLabel, todayKey } from '@/lib/booking';
import { money2, relative } from '@/lib/utils';

type Item = {
  id: string;
  kind: 'confirm' | 'deposit' | 'soon' | 'noshow' | 'unpaid';
  title: string;
  detail: string;
  when: string;
  bookingId?: string;
  action?: { label: string; run: () => Promise<void> };
};

export default function NotificationsPage() {
  const { db, business, update, logActivity } = useBook();
  const d = useDerived();
  const tz = business?.timezone ?? 'Africa/Cairo';
  const currency = business?.currency ?? 'USD';
  const [busy, setBusy] = useState<string | null>(null);

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    const now = Date.now();

    db.bookings
      .filter((b) => b.status === 'pending' && new Date(b.starts_at).getTime() > now)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
      .forEach((b) => {
        const customer = d.customerById[b.customer_id];
        out.push({
          id: `confirm-${b.id}`,
          kind: 'confirm',
          title: `${customer?.name ?? 'A customer'} is waiting for confirmation`,
          detail: `${d.serviceById[b.service_id]?.name ?? 'Service'} with ${d.staffById[b.staff_id]?.name ?? 'the team'} · ${b.reference}`,
          when: `${dayLabel(b.starts_at, tz)} ${timeLabel(b.starts_at, tz)}`,
          bookingId: b.id,
          action: {
            label: 'Confirm',
            run: async () => {
              const ok = await update('bookings', b.id, { status: 'confirmed' });
              if (ok) { toast.success(`${b.reference} confirmed`); logActivity('booking', `${b.reference} confirmed from notifications`, b.id); }
            },
          },
        });
      });

    db.payments
      .filter((p) => p.status === 'due')
      .forEach((p) => {
        const booking = db.bookings.find((b) => b.id === p.booking_id);
        const customer = booking ? d.customerById[booking.customer_id] : null;
        out.push({
          id: `due-${p.id}`,
          kind: 'deposit',
          title: `${money2(p.amount, currency)} deposit still due`,
          detail: `${customer?.name ?? 'Appointment'}${booking ? ` · ${booking.reference}` : ''}`,
          when: booking ? `${dayLabel(booking.starts_at, tz)} ${timeLabel(booking.starts_at, tz)}` : relative(p.created_at),
          bookingId: booking?.id,
          action: {
            label: 'Mark paid',
            run: async () => {
              const ok = await update('payments', p.id, { status: 'paid' });
              if (ok) { toast.success('Deposit marked paid'); logActivity('payment', `Deposit marked paid for ${customer?.name ?? 'an appointment'}`); }
            },
          },
        });
      });

    db.bookings
      .filter((b) => isLive(b) && new Date(b.starts_at).getTime() > now && new Date(b.starts_at).getTime() - now < 3 * 3600 * 1000)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
      .forEach((b) => {
        const customer = d.customerById[b.customer_id];
        out.push({
          id: `soon-${b.id}`,
          kind: 'soon',
          title: `${customer?.name ?? 'A customer'} arrives soon`,
          detail: `${d.serviceById[b.service_id]?.name ?? 'Service'} · ${d.staffById[b.staff_id]?.name ?? 'the team'}`,
          when: `${dayLabel(b.starts_at, tz)} ${timeLabel(b.starts_at, tz)}`,
          bookingId: b.id,
        });
      });

    db.bookings
      .filter((b) => b.status === 'no_show')
      .sort((a, b) => b.starts_at.localeCompare(a.starts_at))
      .slice(0, 5)
      .forEach((b) => {
        const customer = d.customerById[b.customer_id];
        out.push({
          id: `noshow-${b.id}`,
          kind: 'noshow',
          title: `${customer?.name ?? 'A customer'} did not show`,
          detail: `${d.serviceById[b.service_id]?.name ?? 'Service'} · ${b.reference}${Number(business?.no_show_fee ?? 0) > 0 ? ` · fee ${money2(business?.no_show_fee, currency)}` : ''}`,
          when: dayLabel(b.starts_at, tz),
          bookingId: b.id,
        });
      });

    return out;
  }, [db, d, tz, currency, business?.no_show_fee]);

  const groups: { key: Item['kind']; label: string; icon: any; tone: string }[] = [
    { key: 'confirm', label: 'Waiting for confirmation', icon: Clock, tone: 'amber' },
    { key: 'deposit', label: 'Deposits to collect', icon: CreditCard, tone: 'amber' },
    { key: 'soon', label: 'Arriving in the next three hours', icon: CalendarClock, tone: 'primary' },
    { key: 'noshow', label: 'Recent no-shows', icon: UserX, tone: 'rose' },
  ];

  const run = async (item: Item) => {
    if (!item.action) return;
    setBusy(item.id);
    try { await item.action.run(); } finally { setBusy(null); }
  };

  return (
    <>
      <PageHeader
        eyebrow="Insight"
        title="Notifications"
        description="What needs a decision today: bookings waiting on you, deposits to collect and who is about to walk in."
        actions={<Badge tone={items.length ? 'primary' : 'mint'}>{items.length} open</Badge>}
      />

      {items.length === 0 ? (
        <Card className="card-pad text-center">
          <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-mint/50 text-[#0b7a66]"><Bell className="h-5 w-5" /></div>
          <p className="mt-3 text-[14px] font-semibold text-charcoal">Nothing needs you right now</p>
          <p className="mt-1 text-[12.5px] text-muted">Every booking is confirmed, every deposit is in, and nobody is due in the next three hours.</p>
        </Card>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => {
            const rows = items.filter((i) => i.kind === g.key);
            if (!rows.length) return null;
            const Icon = g.icon;
            return (
              <section key={g.key}>
                <div className="mb-2 flex items-center gap-2">
                  <Icon className="h-4 w-4 text-primary" />
                  <h2 className="h2">{g.label}</h2>
                  <Badge tone={g.tone as any}>{rows.length}</Badge>
                </div>
                <Card>
                  <CardContent className="divide-y divide-line py-0">
                    {rows.map((i) => (
                      <div key={i.id} className="flex flex-wrap items-center gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-semibold text-charcoal">{i.title}</p>
                          <p className="truncate text-[11.5px] text-muted">{i.detail}</p>
                        </div>
                        <span className="text-[11.5px] text-subtle">{i.when}</span>
                        {i.action ? (
                          <Button size="sm" variant="secondary" disabled={busy === i.id} onClick={() => run(i)}>
                            <Check className="h-3.5 w-3.5" /> {i.action.label}
                          </Button>
                        ) : i.bookingId ? (
                          <Link href={`/appointments/?b=${i.bookingId}`} className="text-[11.5px] font-semibold text-primary-ink hover:underline">Open</Link>
                        ) : null}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </section>
            );
          })}
        </div>
      )}

      <Card className="mt-5">
        <CardHeader><CardTitle>Team activity</CardTitle><Badge tone="outline">{db.activity.length}</Badge></CardHeader>
        <CardContent className="pt-0">
          {db.activity.length === 0 ? <p className="text-[12px] text-muted">Nothing logged yet.</p> : (
            <ul className="space-y-3">
              {db.activity.slice(0, 10).map((a) => (
                <li key={a.id} className="flex gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                  <div>
                    <p className="text-[12.5px] leading-snug text-charcoal">{a.body}</p>
                    <p className="text-[11px] text-subtle">{a.actor ? `${a.actor} · ` : ''}{relative(a.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
