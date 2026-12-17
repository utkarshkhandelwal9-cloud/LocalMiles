import type { Metadata } from "next";
import { Suspense } from "react";
import { EmailConfirmed } from "@/components/auth/EmailConfirmed";

export const metadata: Metadata = { title: "Email confirmed", robots: { index: false } };

export default function EmailConfirmedPage() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md items-center px-6 py-16">
      <Suspense>
        <EmailConfirmed />
      </Suspense>
    </main>
  );
}
