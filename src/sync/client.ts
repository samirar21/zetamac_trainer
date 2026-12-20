import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

/** Accept the project URL however it was pasted: "https://x.supabase.co", ".../", or the Data API form ".../rest/v1/". */
export function normalizeSupabaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '').replace(/\/(rest|auth)\/v1$/, '');
}

export function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL), import.meta.env.VITE_SUPABASE_ANON_KEY.trim(), {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        // Implicit flow: a magic link opened in a different browser/app (e.g. phone mail app) still works.
        flowType: 'implicit',
      },
    });
  }
  return client;
}
