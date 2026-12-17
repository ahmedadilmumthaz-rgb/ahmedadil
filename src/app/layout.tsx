import type { Metadata, Viewport } from "next";
import { getSiteSettings } from "@/lib/db";
import "./globals.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = getSiteSettings();
  const iconHref = settings.brand_logo_url?.trim() || "/api/favicon";

  return {
    title: `${settings.brand_name || "Ahmed Adil"} — Independent Creative Entrepreneur · Maldives`,
    description:
      settings.hero_intro ||
      "Business Support · Creative Design · Digital Solutions. Turning ideas into practical solutions, helping individuals and businesses get started, get noticed and work smarter.",
    manifest: "/manifest.json",
    icons: {
      icon: [{ url: iconHref }],
      shortcut: [{ url: iconHref }],
      apple: [{ url: iconHref }],
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#081329",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
