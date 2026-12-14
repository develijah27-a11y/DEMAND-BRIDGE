import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DemandBridge Uganda",
    short_name: "DemandBridge",
    description:
      "Uganda's B2B demand-generation and verified business matching marketplace.",
    start_url: "/",
    display: "standalone",
    background_color: "#F4F6FA",
    theme_color: "#111827",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
