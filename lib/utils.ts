import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }

export const money = (n: number | null | undefined, currency = 'USD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(n ?? 0));

export const money2 = (n: number | null | undefined, currency = 'USD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2 }).format(Number(n ?? 0));

export const pct = (n: number | null | undefined) => `${Math.round(Number(n ?? 0))}%`;

export function initials(name: string | null | undefined) {
  if (!name) return '··';
  return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('');
}

export function fmtDate(d: string | null | undefined, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  if (!d) return '—';
  const dt = new Date(d.length <= 10 ? `${d}T00:00:00` : d);
  if (Number.isNaN(dt.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', opts).format(dt);
}

export function daysBetween(a: string | Date, b: string | Date) {
  const A = typeof a === 'string' ? new Date(a) : a;
  const B = typeof b === 'string' ? new Date(b) : b;
  return Math.round((B.getTime() - A.getTime()) / 86400000);
}

export function relative(d: string | null | undefined) {
  if (!d) return '—';
  const dt = new Date(d.length <= 10 ? `${d}T00:00:00` : d);
  const diff = daysBetween(dt, new Date());
  if (diff === 0) return 'today';
  if (diff === 1) return 'yesterday';
  if (diff > 1 && diff < 30) return `${diff}d ago`;
  if (diff < 0 && diff > -30) return `in ${Math.abs(diff)}d`;
  return fmtDate(d);
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export function clamp(n: number, lo = 0, hi = 100) { return Math.min(hi, Math.max(lo, n)); }

export function sum<T>(rows: T[], pick: (r: T) => number) { return rows.reduce((a, r) => a + (pick(r) || 0), 0); }
