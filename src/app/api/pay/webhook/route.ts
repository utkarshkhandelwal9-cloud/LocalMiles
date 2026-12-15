import { hmac, razorpayReady, recordPaidOrder, sameSignature, type Order } from "@/lib/server/razorpay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Backup for guests who close the page before the payment finishes. In the Razorpay dashboard, add this URL
 * (https://localmiles.in/api/pay/webhook) with the "order.paid" event and the same secret as RAZORPAY_WEBHOOK_SECRET.
 */
export async function POST(req: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !razorpayReady()) return new Response("Not set up", { status: 503 });
  const raw = await req.text();
  if (!sameSignature(hmac(secret, raw), req.headers.get("x-razorpay-signature"))) return new Response("Bad signature", { status: 401 });
  const event = JSON.parse(raw) as { event: string; payload?: { order?: { entity: Order }; payment?: { entity: { id: string } } } };
  if (event.event !== "order.paid") return new Response("ignored");
  const order = event.payload?.order?.entity;
  const paymentId = event.payload?.payment?.entity.id;
  if (!order || !paymentId) return new Response("ignored");
  try {
    await recordPaidOrder(order, paymentId);
    return new Response("ok");
  } catch (e) {
    console.error("razorpay webhook", e);
    return new Response("retry", { status: 500 });
  }
}
