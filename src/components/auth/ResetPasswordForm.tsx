"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { homeFor, realAuth, requestPasswordReset, setNewPassword } from "@/lib/auth";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { fetchMyAccount, mirrorSession } from "@/lib/supabase/auth";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Field, TextInput, emailOk, passwordOk } from "./Field";

/** Step 1 (request): email a reset link. Step 2 (set): arrived from the link, choose a new password. */
export function ResetPasswordForm({ mode }: { mode: "request" | "set" }) {
  if (!realAuth) {
    return (
      <div>
        <h1 className="font-display text-4xl leading-tight">Reset password</h1>
        <p className="mt-2 text-ink-muted">Password reset works once the live backend is connected. Demo accounts use the password shown in the README.</p>
      </div>
    );
  }
  return mode === "set" ? <SetPassword /> : <RequestLink />;
}

function RequestLink() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!emailOk(email)) return setError("Please enter a valid email.");
    setBusy(true);
    const err = await requestPasswordReset(email);
    setBusy(false);
    if (err) return setError(err);
    setSent(true);
  };

  return (
    <div>
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-clay">Account help</p>
      <h1 className="font-display text-4xl leading-tight">Reset your password</h1>
      {sent ? (
        <p className="mt-6 rounded-2xl border border-forest/20 bg-forest/5 p-5 text-[15px]" role="status">
          If an account uses <span className="font-semibold">{email.trim()}</span>, a reset link is on its way. Open it on this device.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
          <Field label="Email" error={error}>
            <TextInput type="email" autoComplete="email" value={email} onChange={(e) => (setEmail(e.target.value), setError(""))} invalid={!!error} />
          </Field>
          <Button type="submit" size="lg" className="w-full" disabled={busy || !email}>
            {busy ? "Sending…" : "Email me a reset link"}
          </Button>
        </form>
      )}
      <p className="mt-8 text-sm text-ink-muted">
        Remembered it?{" "}
        <Link href="/login" className="font-medium underline underline-offset-4">
          Back to login
        </Link>
      </p>
    </div>
  );
}

function SetPassword() {
  const router = useRouter();
  const [ready, setReady] = useState<"waiting" | "yes" | "expired">("waiting");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // The link signs the user in (the Supabase client exchanges the code in the URL). Wait for that session.
  useEffect(() => {
    const sb = getSupabaseBrowser()!;
    let settled = false;
    const check = async () => {
      const { data } = await sb.auth.getSession();
      if (data.session && !settled) {
        settled = true;
        setReady("yes");
      }
    };
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => {
      if (session) setTimeout(check, 0);
    });
    void check();
    const timer = setTimeout(() => !settled && setReady("expired"), 6000);
    return () => {
      sub.subscription.unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passwordOk(password)) return setError("Use at least 8 characters.");
    setBusy(true);
    const err = await setNewPassword(password);
    if (err) {
      setBusy(false);
      return setError(err);
    }
    const account = await fetchMyAccount();
    await mirrorSession(account);
    router.push(account ? homeFor(account) : "/");
  };

  return (
    <div>
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-clay">Account help</p>
      <h1 className="font-display text-4xl leading-tight">Choose a new password</h1>
      {ready === "waiting" && <p className="mt-6 text-ink-muted">Checking your link…</p>}
      {ready === "expired" && (
        <p className="mt-6 flex items-start gap-2 rounded-xl bg-clay-soft px-4 py-3 text-sm" role="alert">
          <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0 text-clay" />
          <span>
            This link has expired or was opened on a different device.{" "}
            <Link href="/reset-password" className="font-semibold underline underline-offset-4">
              Request a new one
            </Link>
            .
          </span>
        </p>
      )}
      {ready === "yes" && (
        <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
          <Field label="New password" hint="At least 8 characters." error={error}>
            <TextInput type="password" autoComplete="new-password" value={password} onChange={(e) => (setPassword(e.target.value), setError(""))} invalid={!!error} />
          </Field>
          <Button type="submit" size="lg" className="w-full" disabled={busy || !password}>
            {busy ? "Saving…" : "Save new password"}
          </Button>
        </form>
      )}
    </div>
  );
}
