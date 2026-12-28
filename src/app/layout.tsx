import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: "CleanPilot by D&D Clean – Reinigungs-App", description: "Checklisten, Einsätze, Berichte und Abrechnung" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0f1a2e" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
