import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Framely — Snooker Club OS",
    short_name: "Framely",
    description:
      "Live snooker table timer, split UPI billing, TV wall mode, and anti-skimming owner console.",
    start_url: "/",
    display: "standalone",
    background_color: "#030705",
    theme_color: "#030705",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
