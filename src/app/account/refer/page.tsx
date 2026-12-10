"use client";

import { useSession } from "@/lib/auth";
import { referralCode, travellerReferrals, TRAVELLER_REWARD } from "@/lib/referrals";
import { formatDate, formatPrice } from "@/lib/format";
import { site } from "@/lib/site";
import { ReferShare } from "@/components/account/ReferShare";

const statusLabel = { joined: "Signed up", booked: "Has a booking", completed: "Stay completed · credit earned" } as const;

export default function ReferAndEarn() {
  const { account, state } = useSession();
  if (!account || !state) return null;
  const code = referralCode(account);
  const r = travellerReferrals(state, account.id);

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-forest p-6 text-paper md:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-paper/70">Refer & earn</p>
        <h1 className="mt-2 font-display text-3xl md:text-4xl">Give {formatPrice(TRAVELLER_REWARD)}, get {formatPrice(TRAVELLER_REWARD)}</h1>
        <p className="mt-2 max-w-2xl text-paper/80">Invite a friend. When they complete their first stay booked on {site.name}, you both get {formatPrice(TRAVELLER_REWARD)} travel credit.</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <Stat label="Credit earned" value={formatPrice(r.earned)} />
          <Stat label="On the way" value={formatPrice(r.pending)} />
          <Stat label="Friends invited" value={String(r.friends.length)} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl">Your invite</h2>
        <ReferShare code={code} path={`/signup/customer?ref=${code}`} message={`I book my stays on ${site.name}: zero-commission hotels and a Digital Passport with local perks. Sign up with my link and we both get ₹${TRAVELLER_REWARD} credit:`} />
        {r.invitedBy && <p className="text-sm text-ink-muted">You joined with {r.invitedBy}’s invite. Your {formatPrice(TRAVELLER_REWARD)} welcome credit arrives after your first completed stay.</p>}
      </section>

      <section>
        <h2 className="font-display text-2xl">Friends you invited</h2>
        {r.friends.length === 0 ? (
          <p className="mt-2 text-ink-muted">No one yet. Share your link with friends planning a trip.</p>
        ) : (
          <ul className="mt-3 divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-white">
            {r.friends.map((f, i) => (
              <li key={i} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span><span className="font-medium">{f.name}</span> <span className="text-ink-muted">· joined {formatDate(f.joinedAt.slice(0, 10))}</span></span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${f.status === "completed" ? "bg-forest/10 text-forest" : "bg-ink/5 text-ink-muted"}`}>{statusLabel[f.status]}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-ink/10 bg-white p-5 text-sm text-ink-soft">
        <h2 className="font-semibold text-ink">How it works</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Your friend signs up with your link or code, then books and completes a stay.</li>
          <li>Credit is added for both of you once their stay is completed. Cancelled stays don’t count.</li>
          <li>Credit can be used on bookings once online payment launches. It has no cash value.</li>
        </ul>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-paper/10 p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-paper/70">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}
