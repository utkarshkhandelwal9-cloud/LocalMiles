import { PRICE_PAISE, membershipDue, razorpay, razorpayReady, type Order } from "@/lib/server/razorpay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Starts a ₹99 payment for one passport. */
export async function POST(req: Request) {
  if (!razorpayReady()) return Response.json({ error: "Online payment isn’t switched on yet." }, { status: 503 });
  const code = String((await req.json().catch(() => ({}))).code ?? "").toUpperCase();
  if (!/^[A-Z0-9]{8}$/.test(code)) return Response.json({ error: "Check the passport code." }, { status: 400 });
  const due = await membershipDue(code).catch(() => null);
  if (!due) return Response.json({ error: "We couldn’t start the payment. Please try again." }, { status: 502 });
  if (due.status === "not_found") return Response.json({ error: "We couldn’t find this passport." }, { status: 404 });
  if (due.status === "unlocked") return Response.json({ unlocked: true });
  try {
    const order = await razorpay<Order>("orders", { method: "POST", body: { amount: PRICE_PAISE, currency: "INR", receipt: `pass_${code}`, notes: { passport: code } } });
    return Response.json({ orderId: order.id, amount: order.amount, name: due.name?.split(/\s+/)[0] ?? "" });
  } catch (e) {
    console.error("razorpay order", e);
    return Response.json({ error: "We couldn’t start the payment. Please try again." }, { status: 502 });
  }
}
