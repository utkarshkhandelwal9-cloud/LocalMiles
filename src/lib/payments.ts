"use client";

import type { Membership } from "./types";

/** Real online payment is on once the public Razorpay key is set (the secret stays on the server). */
export const onlinePayments = !!process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayCheckout = new (options: Record<string, unknown>) => { open(): void; on(event: string, fn: (r: { error?: { description?: string } }) => void): void };
declare global {
  interface Window {
    Razorpay?: RazorpayCheckout;
  }
}

function loadCheckout(): Promise<RazorpayCheckout> {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error("checkout")));
    s.onerror = () => reject(new Error("checkout"));
    document.head.appendChild(s);
  });
}

export type PayResult = { membership: Membership } | { unlocked: true } | { error: string } | { cancelled: true };

/** Opens Razorpay for the ₹99 year, then has the server confirm the payment and record the membership. */
export async function payForPassport(code: string, email: string): Promise<PayResult> {
  const post = (url: string, body: unknown) =>
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => ({})) }));
  const order = await post("/api/pay/order", { code });
  if (order.data.unlocked) return { unlocked: true };
  if (!order.ok || !order.data.orderId) return { error: order.data.error ?? "We couldn’t start the payment. Please try again." };
  let Checkout: RazorpayCheckout;
  try {
    Checkout = await loadCheckout();
  } catch {
    return { error: "The payment window didn’t load. Check your connection and try again." };
  }
  return new Promise<PayResult>((resolve) => {
    const rzp = new Checkout({
      key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      order_id: order.data.orderId,
      amount: order.data.amount,
      currency: "INR",
      name: "LocalMiles",
      description: "Digital Passport · 1 year",
      prefill: { name: order.data.name || undefined, email: email.endsWith("@guest.localmiles.in") ? undefined : email },
      theme: { color: "#1F4D3A" },
      modal: { ondismiss: () => resolve({ cancelled: true }) },
      handler: async (r: RazorpayResponse) => {
        const v = await post("/api/pay/verify", r);
        if (!v.ok || !v.data.membership) return resolve({ error: v.data.error ?? "We couldn’t confirm the payment yet. Refresh in a minute." });
        const m = v.data.membership;
        resolve({ membership: { id: m.id, email: email.toLowerCase(), startedAt: m.started_at, until: m.until, amount: m.amount, method: "upi", paymentRef: m.payment_ref ?? undefined } });
      },
    });
    rzp.on("payment.failed", (e) => resolve({ error: e.error?.description ? `Payment failed: ${e.error.description}` : "Payment failed. No money was taken." }));
    rzp.open();
  });
}
