import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, SUPPORT_EMAIL } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The rules for using LocalMiles as a traveller or a business partner.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage eyebrow="Terms" title="Terms of use" intro="By using LocalMiles you agree to these terms. We keep them short and plain.">
      <section>
        <h2>What LocalMiles is</h2>
        <p>LocalMiles connects travellers with hotels and local businesses. Hotels list with zero commission. The Digital Passport gives travellers perks at partner businesses. Each stay and each perk is provided by the hotel or business, not by LocalMiles.</p>
      </section>
      <section>
        <h2>Your account</h2>
        <ul>
          <li>Give accurate details and keep your password private.</li>
          <li>One person per account. Your passport is personal and cannot be shared or resold.</li>
        </ul>
      </section>
      <section>
        <h2>Bookings and payments</h2>
        <ul>
          <li>A booking is confirmed when the hotel confirms it. You can pay online or at the hotel, as shown when you book.</li>
          <li>Cancellation and refund rules are those shown for the hotel when you book.</li>
          <li>The Digital Passport costs ₹99 a year unless shown otherwise, and is valid for the dates shown on it.</li>
        </ul>
      </section>
      <section>
        <h2>Partner offers</h2>
        <ul>
          <li>Offers are set by each business and may have a minimum bill or limits on use. Businesses can change or end an offer.</li>
          <li>Businesses must honour live offers for valid passports and record the true bill amount.</li>
        </ul>
      </section>
      <section>
        <h2>Fair use</h2>
        <p>Don&rsquo;t misuse LocalMiles: no fake bookings, fake redemptions, scraping or attempts to break into accounts. We may suspend accounts that do.</p>
      </section>
      <section>
        <h2>Liability</h2>
        <p>We work hard to keep listings accurate, but hotels and businesses are responsible for their own services. To the extent the law allows, LocalMiles is not liable for losses caused by a hotel or business.</p>
      </section>
      <section>
        <h2>Privacy, changes and contact</h2>
        <p>See our <Link href="/privacy">privacy policy</Link>. We may update these terms and will change the date above when we do. These terms are governed by the laws of India. Contact: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
      </section>
    </LegalPage>
  );
}
