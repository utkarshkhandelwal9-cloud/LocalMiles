/**
 * Supabase connection settings. The URL and publishable key are safe to expose in the browser;
 * row-level security in supabase/migrations decides what each user can read or write.
 * Until both are set, the app keeps running on the local demo data.
 */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
