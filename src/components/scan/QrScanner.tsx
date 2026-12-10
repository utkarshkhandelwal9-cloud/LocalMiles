"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { codeFromScan } from "@/lib/passport";
import { Icon } from "@/components/ui/Icon";

/**
 * Camera scanner for Digital Passport QR codes. Uses the back camera and decodes frames in the browser
 * (nothing leaves the device). Calls onCode once with the 8-character code.
 */
export function QrScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState("Point the camera at the guest’s passport QR code.");

  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const tick = () => {
      if (stopped) return;
      const video = videoRef.current;
      if (video && ctx && video.readyState === video.HAVE_ENOUGH_DATA) {
        // Decode a downscaled frame: fast enough on phones, still sharp enough for a QR at arm's length.
        const scale = Math.min(1, 640 / video.videoWidth);
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const found = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
        if (found?.data) {
          const code = codeFromScan(found.data);
          if (code) {
            stopped = true;
            navigator.vibrate?.(60);
            onCode(code);
            return;
          }
          setHint("That QR code isn’t a Digital Passport.");
        }
      }
      frame = requestAnimationFrame(tick);
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("This browser can’t use the camera. Type the code instead.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        frame = requestAnimationFrame(tick);
      } catch (e) {
        const name = e instanceof DOMException ? e.name : "";
        setError(name === "NotAllowedError" ? "Camera access was blocked. Allow the camera for this site in your browser settings, or type the code instead." : "No camera found. Type the code instead.");
      }
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onCode]);

  return (
    <div className="overflow-hidden rounded-2xl border border-ink/10 bg-ink">
      <div className="relative aspect-square w-full sm:aspect-video">
        {!error && <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full object-cover" />}
        {!error && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-56 w-56 rounded-3xl border-4 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-paper">
            <Icon name="alert" className="h-8 w-8" />
            <p>{error}</p>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-3 bg-paper px-4 py-3">
        <p className="text-sm text-ink-soft" aria-live="polite">{error ? "Scanner unavailable" : hint}</p>
        <button type="button" onClick={onClose} className="shrink-0 rounded-full border border-ink/20 px-4 py-2 text-sm font-semibold">Close</button>
      </div>
    </div>
  );
}
