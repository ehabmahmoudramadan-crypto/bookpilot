import { LayoutDashboard, CalendarDays, BookOpen, Scissors, Users, Contact, BarChart3, Settings } from 'lucide-react';

export const NAV = [
  {
    label: 'Workspace',
    items: [
      { href: '/overview', label: 'Overview', icon: LayoutDashboard },
      { href: '/calendar', label: 'Calendar', icon: CalendarDays },
      { href: '/bookings', label: 'Bookings', icon: BookOpen },
    ],
  },
  {
    label: 'Catalogue',
    items: [
      { href: '/services', label: 'Services', icon: Scissors },
      { href: '/staff', label: 'Staff', icon: Users },
      { href: '/customers', label: 'Customers', icon: Contact },
    ],
  },
  {
    label: 'Insight',
    items: [{ href: '/reports', label: 'Reports', icon: BarChart3 }],
  },
];

export const BOTTOM = { href: '/settings', label: 'Settings', icon: Settings };
