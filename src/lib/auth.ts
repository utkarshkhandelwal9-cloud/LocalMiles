"use client";

import type { Account, CustomerAccount, VendorAccount, VendorTrack } from "./types";
import { getState, update, useAppState } from "./store";
import { currentAccount } from "./auth-core";
import { isSupabaseConfigured } from "./supabase/env";
import { getSupabaseBrowser } from "./supabase/client";
import { fetchMyAccount, friendlyAuthError, isRealAccountId, mirrorSession, toE164 } from "./supabase/auth";

/**
 * One auth API for every screen.
 * - With Supabase configured: real accounts (email + password, phone OTP), roles enforced by the database.
 * - Without it, or for the demo buttons: the local prototype accounts.
 */
export const realAuth = isSupabaseConfigured;

export async function hashPassword(id: string, password: string) {
  const bytes = new TextEncoder().encode(`${id}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export { currentAccount, isRealAccountId };

export function useSession() {
  const s = useAppState();
  return { hydrated: s !== null, account: s ? currentAccount(s) : undefined, state: s };
}

/** Local check only. With real accounts the server decides (and doesn't reveal which emails exist). */
export function emailTaken(email: string) {
  if (realAuth) return false;
  return getState().accounts.some((a) => a.email.toLowerCase() === email.trim().toLowerCase());
}

export type LoginResult = { ok: true; account: Account } | { ok: false; error: string };

const wrongDoor = (role: Account["role"]) =>
  `This is ${{ vendor: "a vendor account. Please use Vendor login", customer: "a customer account. Please use Customer login", admin: "an admin account. Please use Admin login" }[role]}.`;

/** After Supabase signs someone in: load their profile, check they used the right login page, mirror the session. */
async function finishRealLogin(role: Account["role"]): Promise<LoginResult> {
  const account = await fetchMyAccount();
  if (!account) {
    await getSupabaseBrowser()?.auth.signOut();
    return { ok: false, error: "We couldn’t load your account. Please try again." };
  }
  if (account.role !== role) {
    await getSupabaseBrowser()?.auth.signOut();
    return { ok: false, error: wrongDoor(account.role) };
  }
  await mirrorSession(account);
  return { ok: true, account };
}

export async function logIn(email: string, password: string, role: Account["role"]): Promise<LoginResult> {
  const sb = getSupabaseBrowser();
  const local = getState().accounts.find((a) => !isRealAccountId(a.id) && a.email.toLowerCase() === email.trim().toLowerCase());
  if (sb && !local) {
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { ok: false, error: friendlyAuthError(error) };
    return finishRealLogin(role);
  }
  const account = getState().accounts.find((a) => a.email.toLowerCase() === email.trim().toLowerCase());
  if (!account || account.passwordHash !== (await hashPassword(account.id, password))) {
    return { ok: false, error: "That email and password don’t match an account." };
  }
  if (account.role !== role) return { ok: false, error: wrongDoor(account.role) };
  update((s) => {
    s.sessionId = account.id;
  });
  return { ok: true, account };
}

// ── Phone OTP (real accounts only) ─────────────────────────────

/** Sends a 6-digit code by SMS. Travellers can sign up this way; vendors must already have an account. */
export async function sendPhoneCode(phone: string, role: Account["role"]): Promise<string | null> {
  const sb = getSupabaseBrowser();
  if (!sb) return "Mobile number login needs the live backend.";
  const { error } = await sb.auth.signInWithOtp({
    phone: toE164(phone),
    options: { shouldCreateUser: role === "customer", data: role === "customer" ? { role: "customer", phone: phone.trim() } : undefined },
  });
  return error ? friendlyAuthError(error) : null;
}

export async function verifyPhoneCode(phone: string, code: string, role: Account["role"]): Promise<LoginResult> {
  const sb = getSupabaseBrowser();
  if (!sb) return { ok: false, error: "Mobile number login needs the live backend." };
  const { error } = await sb.auth.verifyOtp({ phone: toE164(phone), token: code.trim(), type: "sms" });
  if (error) return { ok: false, error: friendlyAuthError(error) };
  return finishRealLogin(role);
}

// ── Sign up (real accounts) ────────────────────────────────────

export type SignUpResult =
  | { ok: true; account: Account } // signed in straight away
  | { ok: true; account: null; userId: string; checkEmail: true } // email confirmation required
  | { ok: false; error: string };

export async function signUpReal(input: {
  email: string;
  password: string;
  name: string;
  phone: string;
  role: "customer" | "vendor";
  track?: VendorTrack;
  /** Vendors: the hotel or business to file for review (see supabase/migrations/0006). */
  listing?: Record<string, string>;
  redirectPath: string;
}): Promise<SignUpResult> {
  const sb = getSupabaseBrowser();
  if (!sb) return { ok: false, error: "Sign-up needs the live backend." };
  const { data, error } = await sb.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      // Lands on a page that signs them in, or says the email is confirmed if the link opened in another browser.
      emailRedirectTo: `${window.location.origin}/auth/confirmed?next=${encodeURIComponent(input.redirectPath)}`,
      data: { role: input.role, track: input.track, full_name: input.name.trim(), phone: input.phone.trim(), listing: input.listing },
    },
  });
  if (error) return { ok: false, error: friendlyAuthError(error) };
  // Supabase hides whether an email is taken: an existing address comes back with no identities.
  if (!data.user || (data.user.identities && data.user.identities.length === 0)) {
    return { ok: false, error: "An account with this email already exists. Try logging in." };
  }
  if (!data.session) return { ok: true, account: null, userId: data.user.id, checkEmail: true };
  const account = await fetchMyAccount();
  if (!account) return { ok: false, error: "Your account was created, but we couldn’t sign you in. Please log in." };
  await mirrorSession(account);
  return { ok: true, account };
}

// ── Password reset (real accounts) ─────────────────────────────

export async function requestPasswordReset(email: string): Promise<string | null> {
  const sb = getSupabaseBrowser();
  if (!sb) return "Password reset needs the live backend.";
  const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password?mode=set` });
  return error ? friendlyAuthError(error) : null;
}

export async function setNewPassword(password: string): Promise<string | null> {
  const sb = getSupabaseBrowser();
  if (!sb) return "Password reset needs the live backend.";
  const { error } = await sb.auth.updateUser({ password });
  return error ? friendlyAuthError(error) : null;
}

// ── Session ────────────────────────────────────────────────────

/** Demo buttons: switch to a local sample account (signs out any real session first). */
export function logInAs(id: string) {
  void getSupabaseBrowser()?.auth.signOut();
  update((s) => {
    s.sessionId = id;
  });
}

export function logOut() {
  const wasReal = isRealAccountId(getState().sessionId);
  update((s) => {
    s.sessionId = null;
  });
  if (wasReal) void getSupabaseBrowser()?.auth.signOut();
}

export async function changePassword(id: string, current: string, next: string): Promise<string | null> {
  const sb = getSupabaseBrowser();
  if (sb && isRealAccountId(id)) {
    const account = getState().accounts.find((a) => a.id === id);
    if (!account?.email) return "Add an email to your account before setting a password.";
    // Supabase doesn't check the old password itself, so confirm it first.
    const check = await sb.auth.signInWithPassword({ email: account.email, password: current });
    if (check.error) return "Your current password is incorrect.";
    const { error } = await sb.auth.updateUser({ password: next });
    return error ? friendlyAuthError(error) : null;
  }
  const account = getState().accounts.find((a) => a.id === id);
  if (!account || account.passwordHash !== (await hashPassword(id, current))) return "Your current password is incorrect.";
  const hash = await hashPassword(id, next);
  update((s) => {
    const a = s.accounts.find((x) => x.id === id);
    if (a) a.passwordHash = hash;
  });
  return null;
}

/** Saves name/phone (and email). Returns a note for the user, or an error. */
export async function updateAccount(id: string, patch: Partial<Pick<Account, "name" | "phone" | "email">>): Promise<{ error?: string; note?: string }> {
  const sb = getSupabaseBrowser();
  let note: string | undefined;
  if (sb && isRealAccountId(id)) {
    const { error } = await sb.from("profiles").update({ full_name: patch.name, phone: patch.phone }).eq("id", id);
    if (error) return { error: "We couldn’t save your details. Please try again." };
    const current = getState().accounts.find((a) => a.id === id);
    if (patch.email && current && patch.email.toLowerCase() !== current.email.toLowerCase()) {
      const res = await sb.auth.updateUser({ email: patch.email }, { emailRedirectTo: `${window.location.origin}/account/settings` });
      if (res.error) return { error: friendlyAuthError(res.error) };
      note = `We’ve sent a confirmation link to ${patch.email}. Your email changes once you click it.`;
      patch = { ...patch, email: current.email };
    }
  }
  update((s) => {
    const a = s.accounts.find((x) => x.id === id);
    if (a) Object.assign(a, patch);
  });
  return { note };
}

export function homeFor(account: Account) {
  if (account.role === "customer") return "/account";
  if (account.role === "admin") return "/admin";
  return (account as VendorAccount).track === "stays" ? "/vendor/stays" : "/vendor/business";
}

export type { CustomerAccount, VendorAccount };
