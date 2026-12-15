import { formatDate } from "@/lib/format";

/**
 * Booking confirmations, sent from the server.
 * Email: Resend (RESEND_API_KEY, optional EMAIL_FROM). WhatsApp: Meta Cloud API with an approved template
 * (WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_BOOKING_TEMPLATE). Each channel is skipped until its keys are set.
 */
export interface BookingNotice {
  code: string; guest_name: string; email: string | null; phone: string; check_in: string; check_out: string; nights: number; guests: number;
  total: number; hotel: string; hotel_slug: string; address: string; check_in_time: string; room: string; unlocked: boolean;
}

const site = () => process.env.NEXT_PUBLIC_SITE_URL || "https://localmiles.in";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const spaced = (code: string) => `${code.slice(0, 4)} ${code.slice(4)}`;

export const emailReady = () => !!process.env.RESEND_API_KEY;
export const whatsappReady = () => !!(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_BOOKING_TEMPLATE);

export function bookingEmail(b: BookingNotice) {
  const first = b.guest_name.trim().split(/\s+/)[0];
  const passport = `${site()}/passport/${b.code}`;
  const rows: [string, string][] = [
    ["Stay", `${b.hotel}${b.address ? `, ${b.address}` : ""}`],
    ["Room", `${b.room} · ${b.guests} guest${b.guests === 1 ? "" : "s"}`],
    ["Check-in", `${formatDate(b.check_in)} from ${b.check_in_time}`],
    ["Check-out", formatDate(b.check_out)],
    ["Total", `${rupees(b.total)}, paid to the hotel when you arrive`],
  ];
  const html = `<!doctype html><html><body style="margin:0;background:#F5F0E6;font-family:Arial,Helvetica,sans-serif;color:#1F2A24">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#1F4D3A;color:#F5F0E6;padding:24px 28px;font-size:20px;font-weight:bold">LocalMiles</td></tr>
<tr><td style="padding:28px">
<p style="font-size:18px;margin:0 0 8px">Hi ${esc(first)}, your stay is booked.</p>
<p style="margin:0 0 20px;color:#4A564F">Show this code at check-in. It is also your Digital Passport for local perks.</p>
<p style="font-family:Courier New,monospace;font-size:30px;letter-spacing:4px;font-weight:bold;margin:0 0 24px">${spaced(b.code)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">
${rows.map(([k, v]) => `<tr><td style="padding:6px 0;color:#6B756F;width:110px;vertical-align:top">${k}</td><td style="padding:6px 0">${esc(v)}</td></tr>`).join("")}
</table>
${b.unlocked ? "" : `<p style="margin:24px 0 0;color:#4A564F">Your passport is locked until you unlock it: ₹99 covers every trip for a year.</p>`}
<p style="margin:24px 0 0"><a href="${passport}" style="display:inline-block;background:#C4622D;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:999px">Open your passport</a></p>
</td></tr>
<tr><td style="padding:16px 28px;font-size:12px;color:#6B756F;border-top:1px solid #EEE7DA">Zero commission: you pay the hotel directly. Questions about the stay? Reply to this email.</td></tr>
</table></td></tr></table></body></html>`;
  const text = [`Hi ${first}, your stay is booked.`, `Booking and passport code: ${spaced(b.code)}`, ...rows.map(([k, v]) => `${k}: ${v}`), `Passport: ${passport}`].join("\n");
  return { subject: `Booked: ${b.hotel}, ${formatDate(b.check_in, { day: "numeric", month: "short" })} (${spaced(b.code)})`, html, text };
}

export async function sendBookingEmail(b: BookingNotice) {
  if (!emailReady() || !b.email) return "skipped";
  const { subject, html, text } = bookingEmail(b);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || "LocalMiles <bookings@localmiles.in>", to: [b.email], subject, html, text, ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}) }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`email failed: ${res.status}`);
  return "sent";
}

/** Indian mobile numbers to WhatsApp's format: country code and digits only. */
export function whatsappNumber(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.length === 10) return `91${d}`;
  if (d.length === 12 && d.startsWith("91")) return d;
  return d.length >= 11 && d.length <= 15 ? d : null;
}

/**
 * The template must be approved in Meta's WhatsApp Manager, in English ("en"), with four body variables:
 * {{1}} first name, {{2}} hotel, {{3}} dates, {{4}} booking code.
 */
export async function sendBookingWhatsApp(b: BookingNotice) {
  const to = whatsappReady() ? whatsappNumber(b.phone) : null;
  if (!to) return "skipped";
  const version = process.env.WHATSAPP_API_VERSION || "v27.0";
  const params = [b.guest_name.trim().split(/\s+/)[0], b.hotel, `${formatDate(b.check_in, { day: "numeric", month: "short" })} to ${formatDate(b.check_out, { day: "numeric", month: "short" })}`, spaced(b.code)];
  const res = await fetch(`https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", to, type: "template",
      template: { name: process.env.WHATSAPP_BOOKING_TEMPLATE, language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en" }, components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }] },
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`whatsapp failed: ${res.status}`);
  return "sent";
}
