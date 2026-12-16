import { createClient } from "@supabase/supabase-js";
import { env } from "../config/env";

// One shared Supabase client for the whole app.
// It uses the SECRET key, so it must only ever run on the server.
export const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
