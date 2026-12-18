"use client";

import { useMemo, useState } from "react";
import GalleryGrid from "./GalleryGrid";
import type { GalleryItem } from "@/lib/types";

interface Props {
  items: GalleryItem[];
}

export default function GalleryFullView({ items }: Props) {
  const [selectedCategory, setSelectedCategory] = useState("All");

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.category?.trim()) set.add(item.category.trim());
    }
    return ["All", ...Array.from(set)];
  }, [items]);

  const filtered = useMemo(() => {
    if (selectedCategory === "All") return items;
    return items.filter(
      (item) => item.category.trim().toLowerCase() === selectedCategory.toLowerCase()
    );
  }, [items, selectedCategory]);

  return (
    <div>
      {categories.length > 2 && (
        <div
          className="gallery-filter-bar"
          role="tablist"
          aria-label="Filter gallery by category"
        >
          {categories.map((cat) => {
            const isActive = cat === selectedCategory;
            const count =
              cat === "All"
                ? items.length
                : items.filter((i) => i.category.trim() === cat).length;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`gallery-filter-chip ${isActive ? "is-active" : ""}`}
                onClick={() => setSelectedCategory(cat)}
              >
                <span>{cat}</span>
                <small>{count}</small>
              </button>
            );
          })}
        </div>
      )}

      {filtered.length > 0 ? (
        <GalleryGrid items={filtered} variant="full" />
      ) : (
        <div className="gallery-empty">
          <p>No images in this category yet.</p>
        </div>
      )}
    </div>
  );
}
