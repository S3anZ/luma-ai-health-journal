export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

  return {
    url: url?.trim() || "",
    key: key?.trim() || "",
  };
}

export function isSupabaseEnvConfigured(): boolean {
  const { url, key } = getSupabaseEnv();
  return Boolean(url && key);
}
