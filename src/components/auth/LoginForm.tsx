"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { homeFor, logIn, logInAs, realAuth } from "@/lib/auth";
import { demoAccounts } from "@/data/seed";
import { getState } from "@/lib/store";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Field, TextInput, safeNext } from "./Field";
import { SignedInNotice } from "./SignedInNotice";

export function LoginForm({ role, next }: { role: "customer" | "vendor" | "admin"; next?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const go = (id: string) => {
    const account = getState().accounts.find((a) => a.id === id)!;
    router.push(safeNext(next) ?? homeFor(account));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await logIn(email, password, role);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    go(res.account.id);
  };

  const demo = (id: string) => {
    getState(); // make sure demo data is seeded
    logInAs(id);
    go(id);
  };

  const isVendor = role === "vendor";
  if (role === "admin") return <AdminLogin submit={submit} email={email} setEmail={setEmail} password={password} setPassword={setPassword} error={error} setError={setError} busy={busy} demo={() => demo(demoAccounts.admin.id)} />;

  return (
    <div>
      <SignedInNotice />
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-clay">{isVendor ? "Vendor login" : "Customer login"}</p>
      <h1 className="font-display text-4xl leading-tight">{isVendor ? "Welcome back, partner" : "Welcome back"}</h1>
      <p className="mt-2 text-ink-muted">
        {isVendor ? "Manage your property, offers and passport redemptions." : "See your bookings, Digital Passports and saved stays."}
      </p>

      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <Field label="Email">
          <TextInput type="email" autoComplete="email" value={email} onChange={(e) => (setEmail(e.target.value), setError(""))} required />
        </Field>
        <Field label="Password">
          <TextInput type="password" autoComplete="current-password" value={password} onChange={(e) => (setPassword(e.target.value), setError(""))} required />
        </Field>
        {error && (
          <p className="flex items-start gap-2 rounded-xl bg-clay-soft px-4 py-3 text-sm text-ink" role="alert">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0 text-clay" /> {error}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={busy || !email || !password}>
          {busy ? "Logging in…" : "Log in"}
        </Button>
        {realAuth && (
          <p className="text-center text-sm">
            <Link href="/reset-password" className="font-medium text-ink-muted underline underline-offset-4 hover:text-ink">
              Forgot password?
            </Link>
          </p>
        )}
      </form>

      <div className="mt-6 rounded-2xl border border-dashed border-ink/20 p-5">
        <p className="text-sm font-semibold">Exploring the prototype?</p>
        <p className="mt-1 text-sm text-ink-muted">Jump in with a demo account that already has sample data.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {isVendor ? (
            <>
              <Button size="sm" variant="outline" onClick={() => demo(demoAccounts.stays.id)}>
                <Icon name="building" className="h-4 w-4" /> Demo hotel
              </Button>
              <Button size="sm" variant="outline" onClick={() => demo(demoAccounts.business.id)}>
                <Icon name="compass" className="h-4 w-4" /> Demo activity partner
              </Button>
              <Button size="sm" variant="outline" onClick={() => demo(demoAccounts.vjs.id)}>
                <Icon name="coffee" className="h-4 w-4" /> VJs Cafe
              </Button>
            </>
          ) : (
            <Button size="sm" variant="outline" onClick={() => demo(demoAccounts.customer.id)}>
              <Icon name="user" className="h-4 w-4" /> Demo traveller
            </Button>
          )}
        </div>
      </div>

      <p className="mt-8 text-[15px] text-ink-soft">
        New here?{" "}
        <Link href={isVendor ? "/signup/vendor" : `/signup/customer${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-forest underline underline-offset-4">
          {isVendor ? "Register your business" : "Create an account"}
        </Link>
      </p>
      <p className="mt-2 text-sm text-ink-muted">
        {isVendor ? "Travelling with us? " : "Own a hotel or local business? "}
        <Link href={isVendor ? "/login/customer" : "/login/vendor"} className="font-medium underline underline-offset-4">
          {isVendor ? "Customer login" : "Vendor login"}
        </Link>
      </p>
    </div>
  );
}

function AdminLogin(p: {
  submit: (e: FormEvent) => void;
  email: string;
  setEmail: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  error: string;
  setError: (v: string) => void;
  busy: boolean;
  demo: () => void;
}) {
  return (
    <div>
      <SignedInNotice />
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-clay">Platform admin</p>
      <h1 className="font-display text-4xl leading-tight">Admin console</h1>
      <p className="mt-2 text-ink-muted">Geofence zones, radius rules, vendor location approvals, offer eligibility and campaigns.</p>
      <form onSubmit={p.submit} className="mt-8 space-y-4" noValidate>
        <Field label="Email">
          <TextInput type="email" autoComplete="email" value={p.email} onChange={(e) => (p.setEmail(e.target.value), p.setError(""))} required />
        </Field>
        <Field label="Password">
          <TextInput type="password" autoComplete="current-password" value={p.password} onChange={(e) => (p.setPassword(e.target.value), p.setError(""))} required />
        </Field>
        {p.error && (
          <p className="flex items-start gap-2 rounded-xl bg-clay-soft px-4 py-3 text-sm text-ink" role="alert">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0 text-clay" /> {p.error}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={p.busy || !p.email || !p.password}>
          {p.busy ? "Logging in…" : "Log in"}
        </Button>
      </form>
      <div className="mt-6 rounded-2xl border border-dashed border-ink/20 p-5">
        <p className="text-sm font-semibold">Exploring the prototype?</p>
        <Button size="sm" variant="outline" className="mt-3" onClick={p.demo}>
          <Icon name="shield" className="h-4 w-4" /> Demo admin
        </Button>
      </div>
    </div>
  );
}
