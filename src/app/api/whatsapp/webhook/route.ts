import { handleMessage, type BotReply } from "@/lib/whatsapp/bot";
import { isFromMeta, readMessages, sendReply } from "@/lib/whatsapp/cloudApi";
import { databaseBotStore, rpc } from "@/lib/whatsapp/databaseStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const required = ["WHATSAPP_APP_SECRET", "WHATSAPP_VERIFY_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_ACCESS_TOKEN", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"] as const;
const configured = () => required.every((k) => process.env[k]);

const hiddenNumber: BotReply = { type: "text", body: "WhatsApp is hiding your phone number, so I can’t tell which shop you are. Please ask our team to message this number first, then try again." };

/** Meta calls this once, when the webhook is set up. */
export async function GET(req: Request) {
  if (!configured()) return new Response("Not set up", { status: 503 });
  const q = new URL(req.url).searchParams;
  if (q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN) return new Response(q.get("hub.challenge") ?? "");
  return new Response("Forbidden", { status: 403 });
}

export async function POST(req: Request) {
  if (!configured()) return new Response("Not set up", { status: 503 });
  const raw = await req.text();
  if (!isFromMeta(raw, req.headers.get("x-hub-signature-256"), process.env.WHATSAPP_APP_SECRET!)) return new Response("Forbidden", { status: 401 });

  let messages;
  try {
    messages = readMessages(JSON.parse(raw), process.env.WHATSAPP_PHONE_NUMBER_ID!);
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  let failed = false;
  for (const m of messages) {
    try {
      if (!(await rpc<boolean>("wa_claim_message", { p_id: m.id }))) continue;
      try {
        const phone = await rpc<string | null>("wa_identify", { p_phone: m.from.phone ?? null, p_user: m.from.userId ?? null });
        const replies = phone ? await handleMessage(phone, m.input, databaseBotStore(phone, "text" in m.input)) : [hiddenNumber];
        for (const reply of replies) await sendReply(m.from, reply);
      } catch (e) {
        // Un-claim it so WhatsApp's retry works. A redemption that was already saved isn't repeated: the database refuses it.
        await rpc("wa_release_message", { p_id: m.id });
        throw e;
      }
    } catch (e) {
      failed = true;
      console.error("whatsapp webhook:", e instanceof Error ? e.message : "unknown error"); // no codes or phone numbers in logs
    }
  }
  return new Response(failed ? "Retry" : "OK", { status: failed ? 500 : 200 });
}
