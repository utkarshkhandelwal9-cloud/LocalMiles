import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const runtime = "nodejs";
export const dynamicParams = false;
export const generateStaticParams = () => [{ size: "192" }, { size: "512" }, { size: "maskable-512" }];

/** Home-screen icons for the installed app, drawn from the Miles logo (src/app/icon.svg). */
export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  const maskable = size.startsWith("maskable");
  const px = maskable ? 512 : Number(size);
  const svg = await readFile(join(process.cwd(), "src/app/icon.svg"), "utf8");
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  // Maskable icons get a full-bleed background and a safe margin, since phones crop them to their own shape.
  const inner = maskable ? Math.round(px * 0.8) : px;
  return new ImageResponse(
    (
      <div style={{ width: px, height: px, display: "flex", alignItems: "center", justifyContent: "center", background: maskable ? "#FFC42E" : "transparent" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={inner} height={inner} alt="" />
      </div>
    ),
    { width: px, height: px },
  );
}
