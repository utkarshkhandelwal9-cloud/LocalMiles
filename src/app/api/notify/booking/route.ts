import { rpc } from "@/lib/whatsapp/databaseStore";
import { emailReady, sendBookingEmail, sendBookingWhatsApp, whatsappReady, type BookingNotice } from "@/lib/server/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Called by the browser right after a booking is saved. The database hands out each booking's details once,
 * only within an hour of booking, so this can't be used to message anyone else or to resend.
 */
export async function POST(req: Request) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !(emailReady() || whatsappReady())) return Response.json({ sent: false, reason: "not set up" });
  let code = "";
  try {
    code = String((await req.json()).code ?? "");
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  if (!/^[A-Za-z0-9]{8}$/.test(code)) return new Response("Bad request", { status: 400 });
  const notice = await rpc<BookingNotice | null>("claim_booking_notice", { p_code: code }).catch(() => null);
  if (!notice) return Response.json({ sent: false });
  const [email, whatsapp] = await Promise.allSettled([sendBookingEmail(notice), sendBookingWhatsApp(notice)]);
  const out = (r: PromiseSettledResult<string>) => (r.status === "fulfilled" ? r.value : "failed");
  if (email.status === "rejected" || whatsapp.status === "rejected") console.error("booking notice", code, email, whatsapp);
  return Response.json({ email: out(email), whatsapp: out(whatsapp) });
}
