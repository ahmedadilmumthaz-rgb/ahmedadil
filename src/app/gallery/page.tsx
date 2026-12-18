import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import GalleryFullView from "@/components/GalleryFullView";
import { getGalleryItems, getSiteSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const settings = getSiteSettings();
  return {
    title: `Gallery — ${settings.brand_name}`,
    description:
      "Visual archive of creative work, design studies, and island moments from the Maldives.",
  };
}

export default function GalleryPage() {
  const settings = getSiteSettings();
  const items = getGalleryItems({ includeDrafts: false });

  return (
    <main className="gallery-page">
      <header className="gallery-page-topbar">
        <Link
          className="brand"
          href="/"
          aria-label={`${settings.brand_name} home`}
        >
          <span className="brand-mark">
            {settings.brand_logo_url ? (
              <img
                src={settings.brand_logo_url}
                alt={settings.brand_name}
                className="brand-logo-img"
              />
            ) : (
              settings.brand_mark || "A"
            )}
          </span>
          <span>{settings.brand_name}</span>
        </Link>

        <nav className="nav" aria-label="Gallery navigation">
          <Link href="/#work">Selected work</Link>
          <Link href="/#about">About</Link>
          <Link href="/gallery" style={{ color: "var(--gold-light)" }}>
            Gallery
          </Link>
          <Link className="nav-cta" href="/#contact">
            Let&apos;s talk ↗
          </Link>
        </nav>
      </header>

      <div className="gallery-page-shell">
        <Link href="/#gallery" className="gallery-back-link">
          <ArrowLeft size={14} />
          <span>Back to portfolio</span>
        </Link>

        <div className="gallery-page-head">
          <div>
            <p className="gallery-eyebrow">
              Visual archive · {items.length}{" "}
              {items.length === 1 ? "frame" : "frames"}
            </p>
            <h1 className="gallery-page-title">
              Frames, craft &amp; <em>island moments.</em>
            </h1>
          </div>
          <p className="gallery-intro">
            Visual explorations, creative projects, and everyday atmosphere from
            life and work in the Maldives. Click any frame to inspect in full
            view.
          </p>
        </div>

        <GalleryFullView items={items} />

        <footer className="footer-line" style={{ marginTop: 72 }}>
          <div className="footer-left">
            <span>
              © {new Date().getFullYear()} {settings.footer_name}
            </span>
            {settings.footer_tagline && (
              <span className="footer-tagline">{settings.footer_tagline}</span>
            )}
          </div>
          <div className="footer-right">
            <span>{settings.footer_note}</span>
          </div>
        </footer>
      </div>
    </main>
  );
}
