import type { Metadata } from "next";
import { photo } from "@/data/photos";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = { title: "Reset password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const { mode } = await searchParams;
  return (
    <AuthShell
      image={photo("cafeInterior", 1400)}
      imageAlt="A local café"
      quote={{ eyebrow: "Account help", title: "Back to planning in a minute.", body: "We’ll email you a secure link to choose a new password." }}
    >
      <ResetPasswordForm mode={mode === "set" ? "set" : "request"} />
    </AuthShell>
  );
}
