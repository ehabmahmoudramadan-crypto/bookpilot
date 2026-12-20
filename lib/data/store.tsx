'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { toast } from 'sonner';
import { getSupabase, supabaseConfigured } from '@/lib/supabase/client';
import type {
  Activity, Availability, Booking, Branch, Business, Customer, Payment, Service, ServiceStaff, Staff, TimeOff,
} from '@/lib/types';
import { ACTIVE_STATUSES, dayKey, durationOf, isLive } from '@/lib/booking';

export interface Db {
  branches: Branch[];
  staff: Staff[];
  services: Service[];
  service_staff: ServiceStaff[];
  availability: Availability[];
  time_off: TimeOff[];
  customers: Customer[];
  bookings: Booking[];
  payments: Payment[];
  activity: Activity[];
}

const EMPTY: Db = {
  branches: [], staff: [], services: [], service_staff: [], availability: [], time_off: [],
  customers: [], bookings: [], payments: [], activity: [],
};

const TABLES = Object.keys(EMPTY) as (keyof Db)[];

interface Ctx {
  me: Staff | null;
  business: Business | null;
  db: Db;
  loading: boolean;
  error: string | null;
  noWorkspace: boolean;
  email: string | null;
  refresh: () => Promise<void>;
  insert: (table: keyof Db, row: Record<string, any>) => Promise<any | null>;
  insertMany: (table: keyof Db, rows: Record<string, any>[]) => Promise<any[] | null>;
  update: (table: keyof Db, id: string, patch: Record<string, any>) => Promise<boolean>;
  remove: (table: keyof Db, id: string) => Promise<boolean>;
  logActivity: (kind: string, body: string, bookingId?: string | null) => void;
  saveBusiness: (patch: Record<string, any>) => Promise<boolean>;
  createBusiness: (name: string, owner: string) => Promise<boolean>;
  signOut: () => Promise<void>;
}

const DataContext = createContext<Ctx | null>(null);

const PUBLIC_ROUTES = ['/book', '/pricing', '/pilot', '/login'];

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Staff | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [db, setDb] = useState<Db>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noWorkspace, setNoWorkspace] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const mounted = useRef(true);

  useEffect(() => () => { mounted.current = false; }, []);

  const loadAll = useCallback(async (staffRow: Staff) => {
    const sb = getSupabase();
    const results = await Promise.all([
      sb.from('bp_businesses').select('*').eq('id', staffRow.business_id).single(),
      ...TABLES.map((t) => sb.from(`bp_${t}`).select('*')),
    ]);
    const bizRes = results[0] as any;
    if (bizRes?.error) setError(bizRes.error.message);
    setBusiness(bizRes?.data ?? null);
    const next: Db = { ...EMPTY };
    TABLES.forEach((t, i) => {
      const res: any = results[i + 1];
      (next as any)[t] = res?.data ?? [];
    });
    setDb(next);
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) { setLoading(false); setError('Supabase keys are missing from the build.'); return; }
    const sb = getSupabase();
    let cancelled = false;

    const boot = async () => {
      const { data } = await sb.auth.getSession();
      const session = data.session;
      if (!session) {
        if (!cancelled) {
          setLoading(false);
          if (!PUBLIC_ROUTES.some((p) => pathname.startsWith(p))) router.replace('/login/');
        }
        return;
      }
      let { data: staffRow, error: sErr } = await sb.from('bp_staff').select('*').eq('user_id', session.user.id).maybeSingle();
      if (!staffRow) {
        await new Promise((r) => setTimeout(r, 600));
        const retry = await sb.from('bp_staff').select('*').eq('user_id', session.user.id).maybeSingle();
        staffRow = retry.data; sErr = retry.error;
      }
      if (cancelled) return;
      if (sErr) { setError(sErr.message); setLoading(false); return; }
      if (!staffRow) {
        // signed in, but this account owns no BookPilot workspace (for example a
        // session left behind by another product on the same origin)
        setEmail(session.user.email ?? null);
        setNoWorkspace(true);
        setLoading(false);
        return;
      }
      setNoWorkspace(false);
      setError(null);
      setMe(staffRow as Staff);
      setEmail(session.user.email ?? null);
      await loadAll(staffRow as Staff);
      if (cancelled) return;
      setLoading(false);
    };
    boot();

    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') { setMe(null); setDb(EMPTY); setBusiness(null); router.replace('/login/'); }
      if (event === 'SIGNED_IN' && session) { boot(); }
    });
    return () => { cancelled = true; sub.subscription.unsubscribe(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = useCallback(async () => { if (me) await loadAll(me); }, [me, loadAll]);

  const fail = useCallback((message: string) => {
    setError(message);
    toast.error(message);
    if (/jwt|expired|401|invalid claim|refresh token/i.test(message)) {
      getSupabase().auth.signOut().finally(() => router.replace('/login/'));
    }
    return null;
  }, [router]);

  const insert = useCallback(async (table: keyof Db, row: Record<string, any>) => {
    const sb = getSupabase();
    const payload = { ...row, business_id: row.business_id ?? me?.business_id };
    const { data, error: err } = await sb.from(`bp_${table}`).insert(payload).select().single();
    if (err) return fail(err.message);
    setDb((prev) => ({ ...prev, [table]: [...(prev as any)[table], data] }));
    return data;
  }, [me, fail]);

  const insertMany = useCallback(async (table: keyof Db, rows: Record<string, any>[]) => {
    if (!rows.length) return [];
    const sb = getSupabase();
    const payload = rows.map((r) => ({ ...r, business_id: r.business_id ?? me?.business_id }));
    const { data, error: err } = await sb.from(`bp_${table}`).insert(payload).select();
    if (err) return fail(err.message);
    setDb((prev) => ({ ...prev, [table]: [...(prev as any)[table], ...(data ?? [])] }));
    return data ?? [];
  }, [me, fail]);

  const update = useCallback(async (table: keyof Db, id: string, patch: Record<string, any>) => {
    const sb = getSupabase();
    const before = (db as any)[table]?.find((r: any) => r.id === id);
    setDb((prev) => ({ ...prev, [table]: (prev as any)[table].map((r: any) => (r.id === id ? { ...r, ...patch } : r)) }));
    const { error: err } = await sb.from(`bp_${table}`).update(patch).eq('id', id);
    if (err) {
      if (before) setDb((prev) => ({ ...prev, [table]: (prev as any)[table].map((r: any) => (r.id === id ? before : r)) }));
      fail(err.message);
      return false;
    }
    return true;
  }, [db, fail]);

  const remove = useCallback(async (table: keyof Db, id: string) => {
    const sb = getSupabase();
    setDb((prev) => ({ ...prev, [table]: (prev as any)[table].filter((r: any) => r.id !== id) }));
    const { error: err } = await sb.from(`bp_${table}`).delete().eq('id', id);
    if (err) { fail(err.message); return false; }
    return true;
  }, [fail]);

  const logActivity = useCallback((kind: string, body: string, bookingId: string | null = null) => {
    if (!me) return;
    insert('activity', { kind, body, booking_id: bookingId, actor: me.name });
  }, [insert, me]);

  const saveBusiness = useCallback(async (patch: Record<string, any>) => {
    if (!business) return false;
    const sb = getSupabase();
    const before = business;
    setBusiness((prev) => (prev ? { ...prev, ...patch } : prev));
    const { error: err } = await sb.from('bp_businesses').update(patch).eq('id', business.id);
    if (err) { setBusiness(before); setError(err.message); toast.error(err.message); return false; }
    return true;
  }, [business]);

  const createBusiness = useCallback(async (name: string, owner: string) => {
    const sb = getSupabase();
    const { data, error: err } = await sb.rpc('bp_create_business', { p_name: name, p_owner: owner });
    if (err) { setError(err.message); toast.error(err.message); return false; }
    if (data) {
      const { data: staffRow } = await sb.from('bp_staff').select('*').eq('user_id', (await sb.auth.getUser()).data.user?.id ?? '').maybeSingle();
      if (staffRow) { setMe(staffRow as Staff); setNoWorkspace(false); await loadAll(staffRow as Staff); }
    }
    return true;
  }, [loadAll]);

  const signOut = useCallback(async () => {
    await getSupabase().auth.signOut();
    router.replace('/login/');
  }, [router]);

  const value = useMemo<Ctx>(() => ({
    me, business, db, loading, error, noWorkspace, email, refresh, insert, insertMany, update, remove, logActivity, saveBusiness, createBusiness, signOut,
  }), [me, business, db, loading, error, noWorkspace, email, refresh, insert, insertMany, update, remove, logActivity, saveBusiness, createBusiness, signOut]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useBook() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useBook must be used inside DataProvider');
  return ctx;
}

/* ---------- selectors ---------- */

export function useDerived() {
  const { db, business } = useBook();
  const tz = business?.timezone ?? 'Africa/Cairo';
  return useMemo(() => {
    const byId = <T extends { id: string }>(rows: T[]) => Object.fromEntries(rows.map((r) => [r.id, r])) as Record<string, T>;
    const staffById = byId(db.staff);
    const serviceById = byId(db.services);
    const customerById = byId(db.customers);

    const bookingsOn = (key: string) =>
      db.bookings
        .filter((b) => dayKey(b.starts_at, tz) === key)
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at));

    const bookingsBetween = (from: Date, to: Date) =>
      db.bookings.filter((b) => {
        const t = new Date(b.starts_at);
        return t >= from && t < to;
      });

    const paymentsFor = (bookingId: string) => db.payments.filter((p) => p.booking_id === bookingId);
    const paidFor = (bookingId: string) =>
      paymentsFor(bookingId).filter((p) => p.status === 'paid').reduce((a, p) => a + Number(p.amount), 0);
    const dueFor = (bookingId: string) =>
      paymentsFor(bookingId).filter((p) => p.status === 'due').reduce((a, p) => a + Number(p.amount), 0);

    const customerStats = (customerId: string) => {
      const rows = db.bookings.filter((b) => b.customer_id === customerId);
      const completed = rows.filter((b) => b.status === 'completed');
      const spent = completed.reduce((a, b) => a + paidFor(b.id), 0);
      const last = rows.filter((b) => b.status === 'completed').sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0];
      const next = rows.filter((b) => isLive(b) && new Date(b.starts_at) >= new Date()).sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
      const noShows = rows.filter((b) => b.status === 'no_show').length;
      return { total: rows.length, completed: completed.length, spent, last: last?.starts_at ?? null, next: next?.starts_at ?? null, noShows };
    };

    const liveBookings = db.bookings.filter((b) => ACTIVE_STATUSES.includes(b.status as any));

    const staffRevenue = (staffId: string, from: Date, to: Date) =>
      db.bookings
        .filter((b) => b.staff_id === staffId && b.status === 'completed' && new Date(b.starts_at) >= from && new Date(b.starts_at) < to)
        .reduce((a, b) => a + Number(b.price), 0);

    return {
      byId, staffById, serviceById, customerById, bookingsOn, bookingsBetween, paymentsFor, paidFor, dueFor,
      customerStats, liveBookings, staffRevenue, durationOf, tz,
    };
  }, [db, tz]);
}
