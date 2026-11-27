import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv, isSupabaseEnvConfigured } from "./env";

export function isSupabaseConfigured(): boolean {
  return isSupabaseEnvConfigured();
}

let browserClient: SupabaseClient | null = null;

export function createClient(): SupabaseClient | null {
  const { url, key } = getSupabaseEnv();

  if (!url || !key) {
    return null;
  }

  if (!browserClient) {
    browserClient = createBrowserClient(url, key);
  }

  return browserClient;
}
