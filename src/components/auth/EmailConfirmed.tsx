"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { homeFor } from "@/lib/auth";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { fetchMyAccount, mirrorSession } from "@/lib/supabase/auth";
import { Icon } from "@/components/ui/Icon";
import { safeNext } from "./Field";

type State = "checking" | "signed-in" | "log-in" | "failed";

/**
 * Where email-confirmation links land. Signs the person in when the link was opened in the same
 * browser they signed up in; otherwise says the email is confirmed and asks them to log in.
 */
export function EmailConfirmed() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [state, setState] = useState<State>("checking");
  const [problem, setProblem] = useState("");

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const err = params.get("error_description") ?? hash.get("error_description");
    if (err) {
      setProblem(/expired|invalid/i.test(err) ? "This link has expired or was already used." : err);
      return setState("failed");
    }
    const sb = getSupabaseBrowser();
    if (!sb) return setState("log-in");
    let done = false;
    const finish = async () => {
      if (done) return;
      const account = await fetchMyAccount();
      if (!account) return;
      done = true;
      await mirrorSession(account);
      setState("signed-in");
      setTimeout(() => router.replace(next ?? homeFor(account)), 1200);
    };
    void (async () => {
      const code = params.get("code");
      const { data } = await sb.auth.getSession();
      // The code can only be swapped in the browser that signed up; elsewhere this fails quietly.
      if (!data.session && code) await sb.auth.exchangeCodeForSession(code).catch(() => null);
      await finish();
      if (!done) setState("log-in");
    })();
  }, [params, router, next]);

  const login = `/login${next ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <div className="w-full rounded-3xl border border-ink/10 bg-white p-8 text-center">
      {state === "checking" && <p className="text-ink-muted">Checking your link…</p>}
      {state === "signed-in" && (
        <>
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-forest text-paper"><Icon name="check" className="h-6 w-6" /></span>
          <h1 className="mt-4 font-display text-3xl">Email confirmed</h1>
          <p className="mt-2 text-ink-muted">You’re signed in. Taking you to your account…</p>
        </>
      )}
      {state === "log-in" && (
        <>
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-forest text-paper"><Icon name="check" className="h-6 w-6" /></span>
          <h1 className="mt-4 font-display text-3xl">Email confirmed</h1>
          <p className="mt-2 text-ink-muted">Your account is ready. Log in with your email and password to continue.</p>
          <Link href={login} className="mt-6 inline-flex rounded-full bg-forest px-6 py-3 font-semibold text-paper">Log in</Link>
        </>
      )}
      {state === "failed" && (
        <>
          <h1 className="font-display text-3xl">Link didn’t work</h1>
          <p className="mt-2 text-ink-muted">{problem} If you already confirmed your email, just log in. Otherwise sign up again to get a new link.</p>
          <Link href={login} className="mt-6 inline-flex rounded-full bg-forest px-6 py-3 font-semibold text-paper">Log in</Link>
        </>
      )}
    </div>
  );
}
