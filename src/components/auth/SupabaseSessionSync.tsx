"use client";

import { useEffect } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { fetchMyAccount, mirrorSession } from "@/lib/supabase/auth";

/**
 * Keeps the app's session in step with Supabase: page loads, email-confirmation and reset links,
 * token refreshes, and logging out in another tab. Renders nothing.
 */
export function SupabaseSessionSync() {
  useEffect(() => {
    const sb = getSupabaseBrowser();
    if (!sb) return;
    const { data } = sb.auth.onAuthStateChange((event, session) => {
      // Don't await Supabase calls inside this callback (it can deadlock); defer them.
      setTimeout(async () => {
        if (!session) return mirrorSession(null);
        if (event === "TOKEN_REFRESHED") return;
        const account = await fetchMyAccount();
        mirrorSession(account);
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return null;
}
