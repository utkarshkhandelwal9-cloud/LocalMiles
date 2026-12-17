import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, SUPPORT_EMAIL } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What LocalMiles collects, why, who we share it with and how to delete it.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage eyebrow="Privacy" title="Privacy policy" intro="LocalMiles helps travellers book hotels with zero commission and use a Digital Passport for perks at local shops. This page explains, in plain words, what we collect and what we do with it.">
      <section>
        <h2>What we collect</h2>
        <ul>
          <li><strong>Account details:</strong> your name, email address, phone number and password (stored encrypted, we never see it).</li>
          <li><strong>Bookings:</strong> the hotel, dates, guests and amount of each stay you book.</li>
          <li><strong>Digital Passport:</strong> your passport code, when it is valid, and the offers you use, including the bill amount a shop enters when you redeem an offer.</li>
          <li><strong>WhatsApp:</strong> if you or a partner message our WhatsApp number, we receive your WhatsApp number, profile name and the messages you send us, so the bot can reply.</li>
          <li><strong>Business partners:</strong> business name, address, contact person, phone, email and the offers you list.</li>
          <li><strong>Basic technical data:</strong> pages visited and device type, used to keep the site working and secure.</li>
        </ul>
      </section>
      <section>
        <h2>Why we use it</h2>
        <ul>
          <li>To create your account, confirm bookings with hotels and show your passport perks.</li>
          <li>To let partner shops check a passport and record a redemption.</li>
          <li>To reply to you on WhatsApp and email, and to send booking and account messages.</li>
          <li>To show partners how many guests and how much business LocalMiles brought them (as totals).</li>
          <li>To prevent misuse, such as the same offer being used twice.</li>
        </ul>
        <p>We do not sell your data, and we do not use it for third-party advertising.</p>
      </section>
      <section>
        <h2>Who we share it with</h2>
        <ul>
          <li><strong>The hotel you book:</strong> your name, phone and booking details, so they can host you.</li>
          <li><strong>Partner shops:</strong> when you show your passport, the shop sees your first name, your hotel and the offers you can use.</li>
          <li><strong>Service providers that run LocalMiles for us:</strong> Supabase (database, stored in Mumbai, India), Vercel (website hosting), Meta (WhatsApp messages), and our email and payment providers. They process data only to provide their service.</li>
          <li><strong>Authorities,</strong> only when the law requires it.</li>
        </ul>
      </section>
      <section>
        <h2>How long we keep it</h2>
        <p>We keep your account while it is active. Booking and payment records may be kept longer where Indian tax or accounting law requires. WhatsApp conversation steps (like a pending offer) are cleared within 30 minutes; redemption records stay so partners and guests have a history.</p>
      </section>
      <section>
        <h2>Your choices and rights</h2>
        <p>Under India&rsquo;s Digital Personal Data Protection Act, 2023, you can ask us to see, correct or delete your personal data, and withdraw consent. See <Link href="/data-deletion">how to delete your data</Link>.</p>
      </section>
      <section>
        <h2>Security</h2>
        <p>Data is sent over HTTPS, passwords are hashed, and access to the database is restricted by row-level rules so people only see their own records.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>Questions or complaints about your data: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. A human will get back to you.</p>
      </section>
    </LegalPage>
  );
}
