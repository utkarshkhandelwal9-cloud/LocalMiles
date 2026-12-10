"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { passportUrl } from "@/lib/passport";

/** QR code for a Digital Passport. Vendors scan it instead of typing the 8-character code. */
export function PassportQR({ code, size = 132, className = "" }: { code: string; size?: number; className?: string }) {
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toString(passportUrl(code, window.location.origin), { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#152923", light: "#ffffff" } })
      .then((s) => !cancelled && setSvg(s))
      .catch(() => setSvg(null));
    return () => {
      cancelled = true;
    };
  }, [code]);

  return (
    <div
      role="img"
      aria-label={`QR code for passport ${code}`}
      className={`overflow-hidden rounded-xl bg-white p-1.5 [&>svg]:h-full [&>svg]:w-full ${className}`}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    />
  );
}
