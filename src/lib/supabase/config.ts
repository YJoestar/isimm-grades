export interface PublicSupabaseConfig {
  url: string;
  publishableKey: string;
}

/** Safe for browser use: only NEXT_PUBLIC_ values. */
export function getPublicSupabaseConfig(): PublicSupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

export function isSupabasePublicConfigured(): boolean {
  return getPublicSupabaseConfig() !== null;
}
