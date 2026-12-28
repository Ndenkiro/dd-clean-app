import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CleanPilot by D&D Clean", short_name: "CleanPilot", description: "Einsätze, Checklisten und Berichte für Reinigungsteams",
    start_url: "/", scope: "/", display: "standalone", orientation: "portrait", background_color: "#0f1a2e", theme_color: "#0f1a2e", lang: "de",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
