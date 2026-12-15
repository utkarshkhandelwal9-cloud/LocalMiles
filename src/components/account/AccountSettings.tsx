"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { changePassword, logOut, updateAccount, useSession } from "@/lib/auth";
import { getState } from "@/lib/store";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Field, TextInput, emailOk, passwordOk, phoneOk } from "@/components/auth/Field";

/** Personal login details, shared by customers and both vendor tracks. */
export function AccountSettings({ nameLabel = "Full name" }: { nameLabel?: string }) {
  const { account } = useSession();
  const router = useRouter();
  const [profile, setProfile] = useState({ name: account?.name ?? "", email: account?.email ?? "", phone: account?.phone ?? "" });
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!account) return null;

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (profile.name.trim().length < 2) return setProfileMsg({ ok: false, text: "Please enter a name." });
    if (!emailOk(profile.email)) return setProfileMsg({ ok: false, text: "Please enter a valid email." });
    if (!phoneOk(profile.phone)) return setProfileMsg({ ok: false, text: "Please enter a 10-digit phone number." });
    const clash = getState().accounts.some((a) => a.id !== account.id && a.email.toLowerCase() === profile.email.trim().toLowerCase());
    if (clash) return setProfileMsg({ ok: false, text: "Another account already uses that email." });
    const res = await updateAccount(account.id, { name: profile.name.trim(), email: profile.email.trim(), phone: profile.phone.trim() });
    if (res.error) return setProfileMsg({ ok: false, text: res.error });
    setProfileMsg({ ok: true, text: res.note ?? "Saved." });
  };

  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!passwordOk(pw.next)) return setPwMsg({ ok: false, text: "New password needs at least 8 characters." });
    const err = await changePassword(account.id, pw.current, pw.next);
    if (err) return setPwMsg({ ok: false, text: err });
    setPw({ current: "", next: "" });
    setPwMsg({ ok: true, text: "Password updated." });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={saveProfile} className="card space-y-4 p-6" noValidate>
        <h2 className="font-display text-2xl">Personal details</h2>
        <Field label={nameLabel}>
          <TextInput value={profile.name} onChange={(e) => (setProfile({ ...profile, name: e.target.value }), setProfileMsg(null))} autoComplete="name" />
        </Field>
        <Field label="Email">
          <TextInput type="email" value={profile.email} onChange={(e) => (setProfile({ ...profile, email: e.target.value }), setProfileMsg(null))} autoComplete="email" />
        </Field>
        <Field label="Phone">
          <TextInput type="tel" value={profile.phone} onChange={(e) => (setProfile({ ...profile, phone: e.target.value }), setProfileMsg(null))} autoComplete="tel-national" />
        </Field>
        <FormFooter msg={profileMsg} label="Save details" />
      </form>

      <div className="space-y-6">
        <form onSubmit={savePassword} className="card space-y-4 p-6" noValidate>
          <h2 className="font-display text-2xl">Password</h2>
          <Field label="Current password">
            <TextInput type="password" value={pw.current} onChange={(e) => (setPw({ ...pw, current: e.target.value }), setPwMsg(null))} autoComplete="current-password" />
          </Field>
          <Field label="New password" hint="At least 8 characters.">
            <TextInput type="password" value={pw.next} onChange={(e) => (setPw({ ...pw, next: e.target.value }), setPwMsg(null))} autoComplete="new-password" />
          </Field>
          <FormFooter msg={pwMsg} label="Update password" disabled={!pw.current || !pw.next} />
        </form>

        <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <h2 className="font-display text-2xl">Log out</h2>
            <p className="text-sm text-ink-muted">Signed in as {account.email}</p>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              logOut();
              router.push("/");
            }}
          >
            <Icon name="logout" className="h-4 w-4" /> Log out
          </Button>
        </div>
      </div>
    </div>
  );
}

export function FormFooter({ msg, label, disabled }: { msg: { ok: boolean; text: string } | null; label: string; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-3 pt-2">
      <Button type="submit" disabled={disabled}>
        {label}
      </Button>
      {msg && (
        <span className={`inline-flex items-center gap-1.5 text-sm ${msg.ok ? "text-forest" : "text-clay"}`} role="status">
          <Icon name={msg.ok ? "check" : "alert"} className="h-4 w-4" /> {msg.text}
        </span>
      )}
    </div>
  );
}
