# WhatsApp passport bot

A partner sends a guest's 8-character passport code, picks the offer and taps Redeem. No login.
The website keeps working as before. Both use the same records, so a perk used in one place is used in the other.

## What works today
- **Preview**: `/demo/whatsapp` runs the real bot on the prototype's browser data. No real messages are sent.
- **Webhook**: `/api/whatsapp/webhook` is written and tested against a local database, but is switched off (answers 503) until it is set up.

## Going live
1. **Shared database.** Bring back the Supabase backend: migrations 0001–0004 are in the 5 December 2026 backup, then run `supabase/migrations/0005_whatsapp.sql`. The website itself must also use it, or passports booked online won't exist for the bot.
2. **Meta account.** Create a Meta business portfolio and an app with WhatsApp. Meta gives you a test number to start with. For the real one, use a phone number that isn't already on WhatsApp, verify the business, and add a payment method.
3. **Settings in Vercel** (Project → Settings → Environment Variables). Type them there yourself; never put them in chat or in the code.

   | Name | Where it comes from |
   |---|---|
   | `WHATSAPP_PHONE_NUMBER_ID` | Meta app → WhatsApp → API setup |
   | `WHATSAPP_ACCESS_TOKEN` | Meta business settings → System users (permanent token) |
   | `WHATSAPP_APP_SECRET` | Meta app → Settings → Basic |
   | `WHATSAPP_VERIFY_TOKEN` | Any long random text you make up |
   | `SUPABASE_URL` | Supabase → Project settings → API |
   | `SUPABASE_SERVICE_ROLE_KEY` | Same page. Full access to the database |
   | `WHATSAPP_API_VERSION` | Optional, default `v27.0` |

4. **Webhook.** In the Meta app set the address to `https://YOUR-SITE/api/whatsapp/webhook`, enter the same verify token, and subscribe to `messages`.
5. **Link each shop.** An admin adds the owner's and staff's numbers to `business_whatsapp_numbers`, with country code (`919412012345`). There is no admin screen for this yet.

## Cost
Since 1 October 2026 Meta charges for replies. Each business number gets 1,000 free replies a month. One redemption uses about 3 replies, so roughly 330 redemptions a month are free. Check Meta's current INR rate card for the price after that.

## Good to know
- **Yearly membership (₹99).** A passport only works at partners when the guest's membership covers the day the trip starts (`src/lib/membership.ts`). The preview already enforces this, and the bot answers 🔒 "isn’t unlocked yet". Before going live, add a `memberships` table and make `wa_check_passport` return `locked` in the same case.
- People with a WhatsApp username can appear without a phone number. The bot remembers a linked shop's WhatsApp ID the first time it sees both. If the number is hidden on the very first message, message the shop first from the LocalMiles number.
- Anyone holding a linked phone can redeem. Remove a number when staff leave or a phone is lost.
- Ten wrong codes in 10 minutes pauses that number, so codes can't be guessed.
- Offers with a minimum bill: the bot asks the vendor to confirm it but doesn't record the amount.
