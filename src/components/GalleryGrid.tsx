"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import type { GalleryItem } from "@/lib/types";

interface Props {
  items: GalleryItem[];
  variant?: "preview" | "full";
}

export default function GalleryGrid({ items, variant = "preview" }: Props) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  const [visibleIds, setVisibleIds] = useState<Record<number, boolean>>({});
  const gridRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Lightweight one-shot IntersectionObserver for subtle staggered fade-up reveal
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || typeof IntersectionObserver === "undefined") {
      const all: Record<number, boolean> = {};
      for (const item of items) all[item.id] = true;
      setVisibleIds(all);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const newlyVisible: number[] = [];
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = Number((entry.target as HTMLElement).dataset.galleryId);
            if (Number.isFinite(id)) newlyVisible.push(id);
            observer.unobserve(entry.target);
          }
        }
        if (newlyVisible.length > 0) {
          setVisibleIds((prev) => {
            const next = { ...prev };
            for (const id of newlyVisible) next[id] = true;
            return next;
          });
        }
      },
      { threshold: 0.06, rootMargin: "0px 0px -24px 0px" }
    );

    const nodes = grid.querySelectorAll<HTMLElement>("[data-gallery-id]");
    nodes.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [items]);

  // Lock body scroll and bind keyboard navigation when lightbox is open
  useEffect(() => {
    if (activeIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveIndex(null);
      } else if (e.key === "ArrowRight") {
        setActiveIndex((idx) =>
          idx === null ? null : (idx + 1) % items.length
        );
      } else if (e.key === "ArrowLeft") {
        setActiveIndex((idx) =>
          idx === null ? null : (idx - 1 + items.length) % items.length
        );
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeIndex, items.length]);

  const activeItem =
    activeIndex !== null && items[activeIndex] ? items[activeIndex] : null;

  const lightbox = activeItem ? (
    <div
      className="gallery-lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={activeItem.title}
      onClick={() => setActiveIndex(null)}
    >
      <div
        className="gallery-lightbox-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close"
          aria-label="Close image preview"
          onClick={() => setActiveIndex(null)}
        >
          <X size={18} />
        </button>

        {items.length > 1 && (
          <>
            <button
              type="button"
              className="gallery-lightbox-nav is-prev"
              aria-label="Previous image"
              onClick={() =>
                setActiveIndex((idx) =>
                  idx === null ? 0 : (idx - 1 + items.length) % items.length
                )
              }
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="gallery-lightbox-nav is-next"
              aria-label="Next image"
              onClick={() =>
                setActiveIndex((idx) =>
                  idx === null ? 0 : (idx + 1) % items.length
                )
              }
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}

        <div className="gallery-lightbox-media">
          <img src={activeItem.image_url} alt={activeItem.title} />
        </div>

        <div className="gallery-lightbox-bar">
          <div>
            <span className="gallery-lightbox-cat">{activeItem.category}</span>
            <h3>{activeItem.title}</h3>
            {activeItem.caption && <p>{activeItem.caption}</p>}
          </div>
          <span className="gallery-lightbox-counter">
            {String((activeIndex ?? 0) + 1).padStart(2, "0")} /{" "}
            {String(items.length).padStart(2, "0")}
          </span>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <div
        ref={gridRef}
        className={`gallery-grid ${
          variant === "full" ? "is-full" : "is-preview"
        }`}
      >
        {items.map((item, idx) => {
          const isVisible = Boolean(visibleIds[item.id]);
          const delayMs = Math.min(idx, 5) * 55;
          const aspectClass = `is-${item.aspect || "landscape"}`;

          return (
            <button
              key={item.id}
              type="button"
              data-gallery-id={item.id}
              className={`gallery-tile ${aspectClass} ${
                isVisible ? "is-visible" : ""
              }`}
              style={{ "--reveal-delay": `${delayMs}ms` } as React.CSSProperties}
              onClick={() => setActiveIndex(idx)}
              aria-label={`View ${item.title}`}
            >
              <div className="gallery-tile-media">
                <img
                  src={item.image_url}
                  alt={item.title}
                  loading={idx < 3 ? "eager" : "lazy"}
                  decoding="async"
                />
              </div>

              <div className="gallery-tile-veil" aria-hidden="true" />

              <div className="gallery-tile-top">
                <span className="gallery-tile-cat">{item.category}</span>
                <span className="gallery-tile-expand" aria-hidden="true">
                  <ArrowUpRight size={14} />
                </span>
              </div>

              <div className="gallery-tile-copy">
                <h3>{item.title}</h3>
                {item.caption && <p>{item.caption}</p>}
              </div>
            </button>
          );
        })}
      </div>

      {mounted && lightbox ? createPortal(lightbox, document.body) : null}
    </>
  );
}
