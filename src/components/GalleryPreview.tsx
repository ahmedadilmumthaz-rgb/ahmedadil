import Link from "next/link";
import { ArrowRight } from "lucide-react";
import GalleryGrid from "./GalleryGrid";
import type { GalleryItem } from "@/lib/types";

interface Props {
  items: GalleryItem[];
  totalCount: number;
}

export default function GalleryPreview({ items, totalCount }: Props) {
  if (items.length === 0) return null;

  return (
    <section
      className="gallery-section"
      id="gallery"
      aria-label="Visual gallery"
    >
      <div className="gallery-shell">
        <div className="gallery-head">
          <div>
            <p className="gallery-eyebrow">Visual archive · Gallery</p>
            <h2 className="gallery-heading">
              Frames, craft &amp; <em>island moments.</em>
            </h2>
          </div>
          <p className="gallery-intro">
            A curated glimpse into design studies, behind-the-scenes process,
            and moments captured between projects in the Maldives.
          </p>
        </div>

        <GalleryGrid items={items} variant="preview" />

        <div className="gallery-cta-row">
          <Link href="/gallery" className="button button-secondary gallery-more-btn">
            <span>View More</span>
            {totalCount > items.length && (
              <span className="gallery-more-count">
                All {totalCount}
              </span>
            )}
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </section>
  );
}
