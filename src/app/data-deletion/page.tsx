import type { Metadata } from "next";
import { LegalPage, SUPPORT_EMAIL } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Delete your data",
  description: "How to ask LocalMiles to delete your account and personal data.",
  alternates: { canonical: "/data-deletion" },
};

export default function DataDeletionPage() {
  const mail = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Delete my LocalMiles data")}`;
  return (
    <LegalPage eyebrow="Your data" title="Delete your data" intro="You can ask us to delete your LocalMiles account and the personal data linked to it at any time, including messages you sent us on WhatsApp.">
      <section>
        <h2>How to ask</h2>
        <ul>
          <li>Email <a href={mail}>{SUPPORT_EMAIL}</a> with the subject <strong>&ldquo;Delete my LocalMiles data&rdquo;</strong>.</li>
          <li>Send it from the email address on your account, or mention the phone or WhatsApp number you used with us.</li>
        </ul>
      </section>
      <section>
        <h2>What happens next</h2>
        <ul>
          <li>We confirm we received your request within 7 days.</li>
          <li>We delete your account, profile, passport, WhatsApp number link and messages within 30 days.</li>
          <li>Booking and payment records that Indian tax or accounting law requires us to keep are kept only for that purpose, then deleted.</li>
          <li>Redemption totals shown to partner shops are kept without your name.</li>
        </ul>
      </section>
    </LegalPage>
  );
}
