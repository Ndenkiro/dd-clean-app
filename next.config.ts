import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["imapflow", "mailparser", "nodemailer", "web-push"], // für das Docker-Image auf Hetzner
  experimental: { serverActions: { bodySizeLimit: "8mb" } }, // Fotos
};
export default nextConfig;
