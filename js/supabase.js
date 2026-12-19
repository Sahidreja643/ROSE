
import { createClient } from
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

import APP_CONFIG from "./config.js";

if (
  !APP_CONFIG.SUPABASE_URL ||
  !APP_CONFIG.SUPABASE_PUBLISHABLE_KEY
) {
  throw new Error("Supabase configuration is missing.");
}

export const supabase = createClient(
  APP_CONFIG.SUPABASE_URL,
  APP_CONFIG.SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    },
    realtime: {
      params: {
        eventsPerSecond: 10
      }
    }
  }
);

export async function checkSupabaseConnection() {
  const { error } = await supabase
    .from("profiles")
    .select("id")
    .limit(1);

  if (error) {
    console.error("Supabase connection error:", error);
    return false;
  }

  return true;
}
