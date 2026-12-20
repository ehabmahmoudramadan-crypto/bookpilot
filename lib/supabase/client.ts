'use client';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Browser Supabase client.
 * URL + publishable (anon) key are public by design; every table is protected
 * by Row Level Security keyed to the signed-in user's agency, so the key alone
 * grants nothing. The secret key never ships to the client.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const supabaseConfigured = Boolean(url && publishableKey);
export const SUPABASE_URL = url;

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!client) {
    client = createClient(url, publishableKey, {
      auth: {
        // Every product in this portfolio is served from the same github.io origin,
        // so the default storage key would let one product pick up another's session.
        storageKey: 'bookpilot-auth',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}
