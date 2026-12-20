import {
  CalendarDays, CalendarCheck2, Scissors, Users, Contact, Building2, CreditCard, Bell, BarChart3, Settings,
} from 'lucide-react';

export const NAV = [
  {
    label: 'Bookings',
    items: [
      { href: '/calendar', label: 'Calendar', icon: CalendarDays },
      { href: '/appointments', label: 'Appointments', icon: CalendarCheck2 },
      { href: '/customers', label: 'Customers', icon: Contact },
    ],
  },
  {
    label: 'Business',
    items: [
      { href: '/services', label: 'Services', icon: Scissors },
      { href: '/staff', label: 'Staff', icon: Users },
      { href: '/branches', label: 'Branches', icon: Building2 },
      { href: '/payments', label: 'Payments', icon: CreditCard },
    ],
  },
  {
    label: 'Insight',
    items: [
      { href: '/notifications', label: 'Notifications', icon: Bell },
      { href: '/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
];

export const BOTTOM = { href: '/settings', label: 'Settings', icon: Settings };
