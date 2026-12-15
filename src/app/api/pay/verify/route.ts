import { hmac, razorpay, razorpayReady, recordPaidOrder, sameSignature, type Order } from "@/lib/server/razorpay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Razorpay Checkout's success callback: check the signature, then record the year. */
export async function POST(req: Request) {
  if (!razorpayReady()) return Response.json({ error: "Online payment isn’t switched on yet." }, { status: 503 });
  const body = await req.json().catch(() => ({}));
  const orderId = String(body.razorpay_order_id ?? "");
  const paymentId = String(body.razorpay_payment_id ?? "");
  const signature = String(body.razorpay_signature ?? "");
  if (!/^order_\w+$/.test(orderId) || !/^pay_\w+$/.test(paymentId)) return Response.json({ error: "Payment details missing." }, { status: 400 });
  if (!sameSignature(hmac(process.env.RAZORPAY_KEY_SECRET!, `${orderId}|${paymentId}`), signature)) {
    return Response.json({ error: "We couldn’t confirm this payment. If money left your account, it will be refunded." }, { status: 400 });
  }
  try {
    const order = await razorpay<Order>(`orders/${orderId}`);
    const m = await recordPaidOrder(order, paymentId);
    return Response.json({ membership: m });
  } catch (e) {
    console.error("razorpay verify", e);
    return Response.json({ error: "Payment received, but we couldn’t update your passport yet. It will unlock within a few minutes." }, { status: 502 });
  }
}
