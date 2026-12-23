import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Both values are public by design (they ship to every browser). Row level security
// in supabase/schema.sql is what keeps each schedule private to its members.
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = !!(URL && KEY);

let client: SupabaseClient | null = null;

/** The Supabase client, or null when the server isn't set up (the app then stays on this device). */
export function sb(): SupabaseClient | null {
  if (!supabaseConfigured || typeof window === "undefined") return null;
  return (client ??= createClient(URL!, KEY!, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
  }));
}
