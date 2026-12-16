# WhatsApp passport bot

A partner sends a guest's 8-character passport code, picks the offer and taps Redeem. No login.
The website keeps working as before. Both use the same records, so a perk used in one place is used in the other.

## What works today
- **The bot** (`src/lib/whatsapp/bot.ts`): check a code, see the guest's first name and usable offers, redeem, see today's total. Speaks as Miles, the LocalMiles street dog, in English or Hindi (shops send `Hindi` or `English`; the choice is saved per number). Numbers not linked to a shop first pick a language, then get a short menu: travelling, running a business, or talking to the team.
- **Preview**: `/demo/whatsapp` runs the real bot on the prototype's browser data. No real messages are sent.
- **Webhook**: `/api/whatsapp/webhook` uses the live database (migrations 0005 and 0012). It answers 503 until the settings below are added.
- **Admin → WhatsApp numbers**: link or remove the owner's and staff phones for each business, including a one-tap "link the sign-up number".
- **Shop dashboard → WhatsApp**: the shop sees its linked phones and how to use the bot.
- **Booking confirmations to guests** (`/api/notify/booking`) use the same Meta number with an approved template.

## Going live
1. **Meta account.** Create a Meta business portfolio and an app with WhatsApp. Meta gives you a test number to start with. For the real one, use a phone number that isn't already on WhatsApp, verify the business, and add a payment method.
2. **Settings in Vercel** (Project → Settings → Environment Variables). Type them there yourself; never put them in chat or in the code.

   | Name | Where it comes from |
   |---|---|
   | `WHATSAPP_PHONE_NUMBER_ID` | Meta app → WhatsApp → API setup |
   | `WHATSAPP_ACCESS_TOKEN` | Meta business settings → System users (permanent token) |
   | `WHATSAPP_APP_SECRET` | Meta app → Settings → Basic |
   | `WHATSAPP_VERIFY_TOKEN` | Any long random text you make up |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project settings → API. Full access to the database |
   | `NEXT_PUBLIC_WHATSAPP_BOT_NUMBER` | The bot's own number with country code, e.g. `919412012345`, shown to shops |
   | `NEXT_PUBLIC_SUPPORT_EMAIL` | Optional: the team email shown when someone taps "Talk to us". The button is hidden until it is set |
   | `WHATSAPP_BOOKING_TEMPLATE` | Optional: name of the approved booking-confirmation template (4 variables: first name, hotel, dates, code) |
   | `WHATSAPP_API_VERSION` | Optional, default `v27.0` |

3. **Webhook.** In the Meta app set the address to `https://localmiles.in/api/whatsapp/webhook`, enter the same verify token, and subscribe to `messages`.
4. **Link each shop.** Admin → WhatsApp numbers. Add the owner's and staff's phones once the business is approved.
5. **Test.** From a linked phone, send `hi` to the bot number, then a real passport code.

## Cost
Since 1 October 2026 Meta charges for replies. Each business number gets 1,000 free replies a month. One redemption uses about 3 replies, so roughly 330 redemptions a month are free. Check Meta's current INR rate card for the price after that.

## Good to know
- **Yearly membership (₹99).** A passport only works at partners when the guest's membership covers the day the trip starts. The database enforces this, and the bot answers 🔒 "isn’t unlocked yet".
- People with a WhatsApp username can appear without a phone number. The bot remembers a linked shop's WhatsApp ID the first time it sees both. If the number is hidden on the very first message, message the shop first from the LocalMiles number.
- Anyone holding a linked phone can redeem. Remove a number when staff leave or a phone is lost.
- Ten wrong codes in 10 minutes pauses that number, so codes can't be guessed.
- Offers with a minimum bill: the bot asks the vendor to confirm it but doesn't record the amount.
