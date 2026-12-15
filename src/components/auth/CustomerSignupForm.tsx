"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { emailTaken, hashPassword, realAuth, signUpReal } from "@/lib/auth";
import { newId, update } from "@/lib/store";
import { clearReferral, referrerFor } from "@/lib/referrals";
import { Button } from "@/components/ui/Button";
import { Field, TextInput, emailOk, passwordOk, phoneOk, safeNext, type Errors } from "./Field";
import { SignedInNotice } from "./SignedInNotice";
import { ReferralBanner } from "./ReferralBanner";
import { CheckEmail } from "./CheckEmail";

type K = "name" | "email" | "phone" | "password";

export function CustomerSignupForm({ next }: { next?: string }) {
  const router = useRouter();
  const [v, setV] = useState({ name: "", email: "", phone: "", password: "" });
  const [errors, setErrors] = useState<Errors<K>>({});
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [formError, setFormError] = useState("");
  const set = (k: K) => (e: { target: { value: string } }) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: Errors<K> = {};
    if (v.name.trim().length < 2) found.name = "Please enter your full name.";
    if (!emailOk(v.email)) found.email = "Please enter a valid email.";
    else if (emailTaken(v.email)) found.email = "An account with this email already exists. Try logging in.";
    if (!phoneOk(v.phone)) found.phone = "Please enter a 10-digit mobile number.";
    if (!passwordOk(v.password)) found.password = "Use at least 8 characters.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    if (realAuth) {
      const res = await signUpReal({ email: v.email, password: v.password, name: v.name, phone: v.phone, role: "customer", redirectPath: safeNext(next) ?? "/account" });
      setBusy(false);
      if (!res.ok) return setFormError(res.error);
      clearReferral();
      if (!res.account) return setSentTo(v.email.trim());
      return router.push(safeNext(next) ?? "/account");
    }
    const id = newId("cust");
    const passwordHash = await hashPassword(id, v.password);
    update((s) => {
      s.accounts.push({ id, role: "customer", name: v.name.trim(), email: v.email.trim(), phone: v.phone.trim(), passwordHash, createdAt: new Date().toISOString(), referredBy: referrerFor(s, "customer") });
      s.sessionId = id;
    });
    clearReferral();
    router.push(safeNext(next) ?? "/account");
  };

  if (sentTo) return <CheckEmail email={sentTo} loginHref={`/login/customer${next ? `?next=${encodeURIComponent(next)}` : ""}`} />;

  return (
    <div>
      <SignedInNotice />
      <ReferralBanner role="customer" />
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-clay">Customer signup</p>
      <h1 className="font-display text-4xl leading-tight">Create your traveller account</h1>
      <p className="mt-2 text-ink-muted">Keep every booking, Digital Passport and saved stay in one place.</p>
      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <Field label="Full name" error={errors.name}>
          <TextInput autoComplete="name" value={v.name} onChange={set("name")} invalid={!!errors.name} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" error={errors.email}>
            <TextInput type="email" autoComplete="email" value={v.email} onChange={set("email")} invalid={!!errors.email} />
          </Field>
          <Field label="Mobile number" error={errors.phone}>
            <TextInput type="tel" inputMode="numeric" autoComplete="tel-national" value={v.phone} onChange={set("phone")} invalid={!!errors.phone} />
          </Field>
        </div>
        <Field label="Password" error={errors.password} hint="At least 8 characters.">
          <TextInput type="password" autoComplete="new-password" value={v.password} onChange={set("password")} invalid={!!errors.password} />
        </Field>
        {formError && <FormError text={formError} />}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </Button>
        <p className="text-xs text-ink-muted">Bookings you’ve already made with this email will appear in your account.</p>
      </form>
      <p className="mt-8 text-[15px] text-ink-soft">
        Already have an account?{" "}
        <Link href={`/login/customer${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-forest underline underline-offset-4">
          Log in
        </Link>
      </p>
    </div>
  );
}

export function FormError({ text }: { text: string }) {
  return (
    <p className="rounded-xl bg-clay-soft px-4 py-3 text-sm text-ink" role="alert">
      {text}
    </p>
  );
}
