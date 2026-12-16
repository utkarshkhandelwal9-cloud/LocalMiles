/** WhatsApp numbers are stored as country code + digits, e.g. 919412012345. Indian 10-digit mobiles get 91 added. */
export function toWhatsAppNumber(input: string): string | null {
  const d = input.replace(/\D/g, "").replace(/^0+/, "");
  const n = d.length === 10 && /^[6-9]/.test(d) ? `91${d}` : d;
  return /^[1-9][0-9]{9,14}$/.test(n) ? n : null;
}

/** +91 94120 12345 */
export function prettyWhatsApp(n: string) {
  return n.startsWith("91") && n.length === 12 ? `+91 ${n.slice(2, 7)} ${n.slice(7)}` : `+${n}`;
}

/** The LocalMiles bot's own number, shown to shops (public). */
export const BOT_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_BOT_NUMBER ?? "";
