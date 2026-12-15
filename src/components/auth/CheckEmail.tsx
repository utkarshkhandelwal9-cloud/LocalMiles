import Link from "next/link";
import { Icon } from "@/components/ui/Icon";

/** Shown after sign-up when the account needs email confirmation. */
export function CheckEmail({ email, loginHref }: { email: string; loginHref: string }) {
  return (
    <div className="rounded-2xl border border-forest/20 bg-forest/5 p-6" role="status">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-forest text-paper">
        <Icon name="check" className="h-5 w-5" />
      </span>
      <h2 className="mt-4 font-display text-3xl">Check your email</h2>
      <p className="mt-2 text-[15px] text-ink-soft">
        We sent a confirmation link to <span className="font-semibold">{email}</span>. Open it on this device to finish creating your account.
      </p>
      <p className="mt-4 text-sm text-ink-muted">
        Didn’t get it? Check spam, or wait a minute and{" "}
        <Link href={loginHref} className="font-medium underline underline-offset-4">
          try logging in
        </Link>
        .
      </p>
    </div>
  );
}
