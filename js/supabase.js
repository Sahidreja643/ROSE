
import { createClient } from
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

import { APP_CONFIG } from "./config.js";

export const supabase = createClient(
  APP_CONFIG.supabase.url,
  APP_CONFIG.supabase.publishableKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);

export async function checkSupabaseConnection() {
  const { error } = await supabase
    .from("profiles")
    .select("id")
    .limit(1);

  if (error) {
    console.error("Supabase connection:", error.message);
    return false;
  }

  return true;
}
