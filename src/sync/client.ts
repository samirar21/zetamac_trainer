import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

/** Accept the project URL however it was pasted: "https://x.supabase.co", ".../", or the Data API form ".../rest/v1/". */
export function normalizeSupabaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '').replace(/\/(rest|auth)\/v1$/, '');
}

/** Is Google switched on in the Supabase project? Unknown (offline, blocked) counts as yes, so the real attempt decides. */
export async function googleEnabled(): Promise<boolean> {
  try {
    const r = await fetch(`${normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL)}/auth/v1/settings`, {
      headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY.trim() },
    });
    if (!r.ok) return true;
    const s = (await r.json()) as { external?: { google?: boolean } };
    return s.external?.google !== false;
  } catch {
    return true;
  }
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
