import { createHmac, timingSafeEqual } from "node:crypto";
import { rpc } from "@/lib/whatsapp/databaseStore";

/**
 * Razorpay for the ₹99 yearly membership. Needs RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and SUPABASE_SERVICE_ROLE_KEY on the server,
 * NEXT_PUBLIC_RAZORPAY_KEY_ID in the browser, and optionally RAZORPAY_WEBHOOK_SECRET for the backup webhook.
 * The membership is written by the server only after Razorpay's signature checks out.
 */
export const PRICE_PAISE = 9900;
export const razorpayReady = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.SUPABASE_SERVICE_ROLE_KEY);

const auth = () => `Basic ${Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64")}`;

export async function razorpay<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method: init?.method ?? "GET",
    headers: { Authorization: auth(), "Content-Type": "application/json" },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`razorpay ${path}: ${res.status}`);
  return (await res.json()) as T;
}

export function sameSignature(expectedHex: string, given: string | null) {
  if (!given) return false;
  const a = Buffer.from(expectedHex, "utf8");
  const b = Buffer.from(given, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export const hmac = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest("hex");

export type Order = { id: string; amount: number; currency: string; status: string; notes?: { passport?: string } };

/** Records the year for the passport behind a paid order. Safe to call twice for the same payment. */
export async function recordPaidOrder(order: Order, paymentId: string) {
  const code = order.notes?.passport;
  if (!code || order.amount !== PRICE_PAISE || order.currency !== "INR") throw new Error("order does not match a membership");
  return rpc<{ id: string; email: string; started_at: string; until: string; amount: number; method: string; payment_ref: string | null }>("pay_membership", { p_code: code, p_payment_ref: paymentId });
}

export const membershipDue = (code: string) => rpc<{ status: "due" | "unlocked" | "not_found"; name?: string }>("membership_due", { p_code: code });
