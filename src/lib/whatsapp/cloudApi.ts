import { createHmac, timingSafeEqual } from "node:crypto";
import type { BotInput, BotReply } from "./bot";

/** Translates between our bot and Meta's WhatsApp Cloud API. Server only. */

/** WhatsApp can hide the phone number of people who use a username; then only the user id is there. */
export interface Sender {
  phone?: string;
  userId?: string;
}

export interface Incoming {
  id: string;
  from: Sender;
  input: BotInput;
}

/** Meta signs every webhook with the app secret; anything else is not from WhatsApp. */
export function isFromMeta(rawBody: string, signature: string | null, appSecret: string) {
  const expected = Buffer.from(`sha256=${createHmac("sha256", appSecret).update(rawBody).digest("hex")}`);
  const given = Buffer.from(signature ?? "");
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function readMessages(payload: any, phoneNumberId: string): Incoming[] {
  const out: Incoming[] = [];
  for (const entry of payload?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      const value = change?.value;
      // Delivery receipts have no messages; other numbers on the account aren't ours to answer.
      if (value?.metadata?.phone_number_id !== phoneNumberId) continue;
      for (const m of value?.messages ?? []) {
        const from: Sender = { phone: m?.from || undefined, userId: m?.from_user_id || undefined };
        if (typeof m?.id !== "string" || (!from.phone && !from.userId)) continue;
        const tap = m.interactive?.button_reply?.id ?? m.interactive?.list_reply?.id;
        // Photos, voice notes and the like become empty text, which gets the help message.
        out.push({ id: m.id, from, input: tap ? { tap: String(tap) } : { text: String(m.text?.body ?? "").slice(0, 500) } });
      }
    }
  }
  return out;
}

export function toCloudMessage(to: Sender, reply: BotReply) {
  const base = { messaging_product: "whatsapp", recipient_type: "individual", ...(to.phone ? { to: to.phone } : { recipient: to.userId }) };
  if (reply.type === "text") return { ...base, type: "text", text: { body: reply.body, preview_url: false } };
  const body = { text: reply.body.slice(0, 1024) };
  if (reply.type === "buttons")
    return { ...base, type: "interactive", interactive: { type: "button", body, action: { buttons: reply.buttons.map((b) => ({ type: "reply", reply: b })) } } };
  return { ...base, type: "interactive", interactive: { type: "list", body, action: { button: reply.button, sections: [{ title: "Offers", rows: reply.rows }] } } };
}

export async function sendReply(to: Sender, reply: BotReply) {
  const version = process.env.WHATSAPP_API_VERSION || "v27.0";
  const res = await fetch(`https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(toCloudMessage(to, reply)),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`WhatsApp send failed: ${res.status}`);
}
