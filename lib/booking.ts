import type { Booking, Business, Availability } from '@/lib/types';

/* ---------- timezone-safe helpers: every booking time is stored in UTC ---------- */

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function partsInZone(date: Date, tz: string) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const out: Record<string, string> = {};
  for (const p of dtf.formatToParts(date)) out[p.type] = p.value;
  return out;
}

function zoneOffsetMs(date: Date, tz: string) {
  const p = partsInZone(date, tz);
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return asUtc - date.getTime();
}

/** Turns a wall-clock time in the business timezone into the UTC instant it names. */
export function zonedToUtc(y: number, m: number, d: number, hh: number, mm: number, tz: string): Date {
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let ts = guess - zoneOffsetMs(new Date(guess), tz);
  ts = guess - zoneOffsetMs(new Date(ts), tz);
  return new Date(ts);
}

export function toDate(v: string | Date): Date {
  return v instanceof Date ? v : new Date(v);
}

/** YYYY-MM-DD of the instant in the given zone. */
export function dayKey(v: string | Date, tz: string): string {
  const p = partsInZone(toDate(v), tz);
  return `${p.year}-${p.month}-${p.day}`;
}

export function todayKey(tz: string): string {
  return dayKey(new Date(), tz);
}

export function timeLabel(v: string | Date, tz: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(toDate(v));
}

export function hourLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h < 12 ? 'am' : 'pm';
  const base = h % 12 === 0 ? 12 : h % 12;
  return `${base}${suffix}`;
}

export function dayLabel(v: string | Date, tz: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }) {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, ...opts }).format(toDate(v));
}

export function minutesInZone(v: string | Date, tz: string): number {
  const p = partsInZone(toDate(v), tz);
  return (+p.hour % 24) * 60 + +p.minute;
}

export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/** Monday-first week start for a YYYY-MM-DD key. */
export function weekStart(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay(); // 0 = Sunday
  const back = dow === 0 ? 6 : dow - 1;
  return addDays(key, -back);
}

export function weekdayOf(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function dateFromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

export function rangeFor(key: string, tz: string): { from: Date; to: Date } {
  const [y, m, d] = key.split('-').map(Number);
  const from = zonedToUtc(y, m, d, 0, 0, tz);
  const next = addDays(key, 1);
  const [y2, m2, d2] = next.split('-').map(Number);
  return { from, to: zonedToUtc(y2, m2, d2, 0, 0, tz) };
}

/* ---------- scheduling maths ---------- */

export const ACTIVE_STATUSES = ['pending', 'confirmed', 'completed'] as const;

export function isLive(b: Booking) {
  return b.status === 'pending' || b.status === 'confirmed';
}

export function durationOf(b: Booking) {
  return Math.max(5, Math.round((new Date(b.ends_at).getTime() - new Date(b.starts_at).getTime()) / 60000));
}

export function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) {
  return aStart < bEnd && bStart < aEnd;
}

export interface Slot {
  startsAt: Date;
  staffId: string;
}

/**
 * Local (in-app) slot search, used by the staff-side booking dialog.
 * Mirrors the rules the public booking function enforces: staff weekly hours,
 * service duration, existing live bookings and time off.
 */
export function findSlots(opts: {
  dateKey: string;
  tz: string;
  durationMin: number;
  stepMin: number;
  staffIds: string[];
  availability: Availability[];
  bookings: Booking[];
  timeOff: { staff_id: string; starts_at: string; ends_at: string }[];
  now?: Date;
}): Slot[] {
  const { dateKey, tz, durationMin, stepMin, staffIds, availability, bookings, timeOff } = opts;
  const now = opts.now ?? new Date();
  const weekday = weekdayOf(dateKey);
  const out: Slot[] = [];
  for (const staffId of staffIds) {
    const windows = availability.filter((a) => a.staff_id === staffId && a.weekday === weekday);
    for (const w of windows) {
      for (let min = w.start_min; min + durationMin <= w.end_min; min += Math.max(stepMin, 5)) {
        const [y, m, d] = dateKey.split('-').map(Number);
        const start = zonedToUtc(y, m, d, Math.floor(min / 60), min % 60, tz);
        const end = new Date(start.getTime() + durationMin * 60000);
        if (start < now) continue;
        const clash = bookings.some(
          (b) => b.staff_id === staffId && isLive(b) && overlaps(start, end, new Date(b.starts_at), new Date(b.ends_at)),
        );
        if (clash) continue;
        const off = timeOff.some(
          (t) => t.staff_id === staffId && overlaps(start, end, new Date(t.starts_at), new Date(t.ends_at)),
        );
        if (off) continue;
        out.push({ startsAt: start, staffId });
      }
    }
  }
  return out.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

/** Utilisation: booked minutes over available minutes for the given day window. */
export function utilisationFor(opts: {
  from: Date;
  to: Date;
  tz: string;
  staffIds: string[];
  availability: Availability[];
  bookings: Booking[];
}) {
  const { from, to, tz, staffIds, availability, bookings } = opts;
  let available = 0;
  let booked = 0;
  const day = new Date(from);
  while (day < to) {
    const key = dayKey(day, tz);
    const weekday = weekdayOf(key);
    for (const staffId of staffIds) {
      for (const w of availability.filter((a) => a.staff_id === staffId && a.weekday === weekday)) {
        available += w.end_min - w.start_min;
      }
    }
    day.setUTCDate(day.getUTCDate() + 1);
  }
  for (const b of bookings) {
    const start = new Date(b.starts_at);
    if (start < from || start >= to) continue;
    if (b.status === 'cancelled') continue;
    booked += durationOf(b);
  }
  return available ? Math.min(100, Math.round((booked / available) * 100)) : 0;
}

export function businessHourRange(availability: Availability[], staffIds: string[]) {
  const rows = availability.filter((a) => staffIds.includes(a.staff_id));
  if (!rows.length) return { start: 8, end: 20 };
  const start = Math.floor(Math.min(...rows.map((r) => r.start_min)) / 60);
  const end = Math.ceil(Math.max(...rows.map((r) => r.end_min)) / 60);
  return { start: Math.max(0, start), end: Math.min(24, end) };
}

export function publicUrl(business: Business | null) {
  if (!business) return '';
  const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ehabmahmoudramadan-crypto.github.io';
  return `${origin}${base}/book/?b=${business.slug}`;
}
