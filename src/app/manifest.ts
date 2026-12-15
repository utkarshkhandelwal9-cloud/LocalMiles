import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LocalMiles",
    short_name: "LocalMiles",
    description: "Zero-commission stays and a Digital Passport for local perks.",
    start_url: "/passport",
    scope: "/",
    display: "standalone",
    background_color: "#F5F1EA",
    theme_color: "#1F4D3A",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png" },
      { src: "/pwa-icon/maskable-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "My Passport", url: "/passport" }, { name: "Hotels in Rishikesh", url: "/destinations/rishikesh" }],
  };
}
