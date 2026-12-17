import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ahmed Adil — Independent Creative Entrepreneur · Maldives",
  description:
    "Business Support · Creative Design · Digital Solutions. Turning ideas into practical solutions, helping individuals and businesses get started, get noticed and work smarter.",
  manifest: "/manifest.json",
};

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
