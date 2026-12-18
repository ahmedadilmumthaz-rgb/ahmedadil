"use client";

import { useState } from "react";
import {
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import type { GalleryAspect, GalleryItem } from "@/lib/types";

interface Props {
  items: GalleryItem[];
  onItemsChange: (next: GalleryItem[]) => void;
  notify: (msg: string) => void;
}

interface GalleryFormState {
  id: number;
  title: string;
  caption: string;
  category: string;
  image_url: string;
  aspect: GalleryAspect;
  featured: boolean;
  sort_order: number;
  published: boolean;
}

const EMPTY_FORM: GalleryFormState = {
  id: 0,
  title: "",
  caption: "",
  category: "Creative",
  image_url: "",
  aspect: "landscape",
  featured: true,
  sort_order: 1,
  published: true,
};

const ASPECT_OPTIONS: { value: GalleryAspect; label: string }[] = [
  { value: "landscape", label: "Standard (4:3)" },
  { value: "wide", label: "Wide Feature (2 cols)" },
  { value: "square", label: "Square (1:1)" },
  { value: "portrait", label: "Portrait (4:5)" },
];

export default function GalleryTab({ items, onItemsChange, notify }: Props) {
  const [form, setForm] = useState<GalleryFormState | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "gallery");
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      let json: { url?: string; error?: string } = {};
      try {
        json = (await res.json()) as { url?: string; error?: string };
      } catch {
        // Non-JSON response
      }
      if (res.ok && json.url) {
        const uploadedUrl = json.url;
        setForm((prev) => (prev ? { ...prev, image_url: uploadedUrl } : prev));
        if (form && form.id > 0) {
          const patchRes = await fetch(`/api/admin/gallery/${form.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ image_url: uploadedUrl }),
          });
          let patchJson: { item?: GalleryItem } = {};
          try {
            patchJson = (await patchRes.json()) as { item?: GalleryItem };
          } catch {
            // Non-JSON response
          }
          if (patchRes.ok && patchJson.item) {
            onItemsChange(
              items.map((it) =>
                it.id === patchJson.item!.id ? patchJson.item! : it
              )
            );
            notify("Gallery image uploaded & saved");
          } else {
            notify("Image uploaded — click Save Image to apply");
          }
        } else {
          notify("Gallery image uploaded");
        }
      } else {
        notify(
          res.status === 413
            ? json.error || "Image is too large for server limit (max 20MB)."
            : json.error || `Upload failed (HTTP ${res.status})`
        );
      }
    } catch {
      notify("Network error while uploading image.");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const isEdit = form.id > 0;
    const res = await fetch(
      isEdit ? `/api/admin/gallery/${form.id}` : "/api/admin/gallery",
      {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      }
    );
    const json = (await res.json()) as { item?: GalleryItem; error?: string };
    if (!res.ok || !json.item) {
      notify(json.error || "Could not save gallery image");
      return;
    }

    if (isEdit) {
      onItemsChange(
        items.map((it) => (it.id === json.item!.id ? json.item! : it))
      );
      notify("Gallery item updated");
    } else {
      onItemsChange([...items, json.item]);
      notify("Added to gallery");
    }
    setForm(null);
  };

  const toggleFeatured = async (item: GalleryItem) => {
    const res = await fetch(`/api/admin/gallery/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ featured: item.featured ? 0 : 1 }),
    });
    const json = (await res.json()) as { item?: GalleryItem };
    if (res.ok && json.item) {
      onItemsChange(
        items.map((it) => (it.id === json.item!.id ? json.item! : it))
      );
      notify(
        json.item.featured
          ? "Pinned to homepage preview grid"
          : "Shown on full /gallery page only"
      );
    }
  };

  const togglePublished = async (item: GalleryItem) => {
    const res = await fetch(`/api/admin/gallery/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: item.published ? 0 : 1 }),
    });
    const json = (await res.json()) as { item?: GalleryItem };
    if (res.ok && json.item) {
      onItemsChange(
        items.map((it) => (it.id === json.item!.id ? json.item! : it))
      );
      notify(json.item.published ? "Gallery item published" : "Moved to draft");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this image from the gallery permanently?")) return;
    const res = await fetch(`/api/admin/gallery/${id}`, { method: "DELETE" });
    if (res.ok) {
      onItemsChange(items.filter((it) => it.id !== id));
      notify("Gallery image deleted");
    }
  };

  const featuredCount = items.filter((i) => i.featured && i.published).length;

  return (
    <div>
      {form && (
        <div
          className="cms-panel"
          style={{ borderColor: "rgba(240,183,68,.5)" }}
        >
          <div className="cms-panel-head">
            <div>
              <h2>
                {form.id > 0
                  ? `Edit Gallery Frame: ${form.title}`
                  : "Add Gallery Image"}
              </h2>
              <p>
                Featured images appear in the homepage gallery preview; all
                published images appear on /gallery.
              </p>
            </div>
            <button
              type="button"
              className="cms-btn cms-btn-sm"
              onClick={() => setForm(null)}
            >
              Cancel
            </button>
          </div>

          <form onSubmit={handleSave}>
            <div className="cms-grid-2">
              <div className="cms-field">
                <label>Title</label>
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Golden Hour over Nellaidhoo"
                  required
                />
              </div>
              <div className="cms-field">
                <label>Category</label>
                <input
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                  placeholder="Creative, Atmosphere, Island Life, Branding..."
                  required
                />
              </div>
            </div>

            <div className="cms-field">
              <label>Image URL or Upload</label>
              <div className="cms-upload-card">
                <div className="cms-upload-thumb">
                  {form.image_url ? (
                    <img
                      src={form.image_url}
                      alt="Gallery preview"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    <span>IMG</span>
                  )}
                </div>
                <div className="cms-upload-fields">
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <input
                      style={{ flex: 1, minWidth: 200 }}
                      value={form.image_url}
                      onChange={(e) =>
                        setForm({ ...form, image_url: e.target.value })
                      }
                      placeholder="/api/uploads/... or https://..."
                      required
                    />
                    <label className="cms-btn" style={{ margin: 0 }}>
                      <Upload size={14} />
                      {uploading ? "Uploading..." : "Upload Image"}
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (f) handleUpload(f);
                        }}
                      />
                    </label>
                  </div>
                  <p className="cms-upload-hint">
                    Supports PNG, JPG, WebP, AVIF up to 20MB. Uploaded files are
                    saved directly to your server.
                  </p>
                </div>
              </div>
            </div>

            <div className="cms-field">
              <label>Short Caption (Optional)</label>
              <input
                value={form.caption}
                onChange={(e) => setForm({ ...form, caption: e.target.value })}
                placeholder="One-line note shown on the card and in lightbox view"
              />
            </div>

            <div className="cms-grid-2">
              <div className="cms-field">
                <label>Grid Layout Tile Size</label>
                <select
                  value={form.aspect}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      aspect: e.target.value as GalleryAspect,
                    })
                  }
                >
                  {ASPECT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="cms-field">
                <label>Display Order</label>
                <input
                  type="number"
                  value={form.sort_order}
                  onChange={(e) =>
                    setForm({ ...form, sort_order: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 20,
                marginBottom: 18,
              }}
            >
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 13,
                  color: "#f7f3ec",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) =>
                    setForm({ ...form, featured: e.target.checked })
                  }
                />
                Feature on Homepage Preview Grid (up to 6 shown)
              </label>

              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 13,
                  color: "#f7f3ec",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={form.published}
                  onChange={(e) =>
                    setForm({ ...form, published: e.target.checked })
                  }
                />
                Published
              </label>
            </div>

            <button type="submit" className="cms-btn cms-btn-gold">
              {form.id > 0 ? "Save Gallery Item" : "Add to Gallery"}
            </button>
          </form>
        </div>
      )}

      <div className="cms-panel">
        <div className="cms-panel-head">
          <div>
            <h2>Visual Gallery ({items.length})</h2>
            <p>
              {featuredCount} pinned to the homepage preview grid · All
              published frames are browsable on{" "}
              <Link
                href="/gallery"
                target="_blank"
                style={{ color: "#ffda8a", textDecoration: "underline" }}
              >
                /gallery
              </Link>
              .
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link
              href="/gallery"
              target="_blank"
              className="cms-btn cms-btn-sm"
            >
              <ExternalLink size={14} /> View /gallery
            </Link>
            <button
              type="button"
              className="cms-btn cms-btn-gold"
              onClick={() =>
                setForm({
                  ...EMPTY_FORM,
                  sort_order: items.length + 1,
                })
              }
            >
              <Plus size={15} /> Add Image
            </button>
          </div>
        </div>

        <div className="cms-action-grid">
          {items.map((item) => (
            <div
              key={item.id}
              className={`cms-action-card ${item.featured ? "is-live" : ""}`}
            >
              <div
                className="cms-action-thumb"
                style={{ padding: 0, overflow: "hidden" }}
              >
                <img
                  src={item.image_url}
                  alt={item.title}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    maxHeight: "none",
                  }}
                />
                {item.featured ? (
                  <span className="cms-live-tag">Homepage</span>
                ) : null}
                {!item.published ? (
                  <span className="cms-timer-pill">Draft</span>
                ) : null}
              </div>

              <div className="cms-action-body">
                <h3>{item.title}</h3>
                <p>
                  {item.category} · {item.aspect}
                </p>

                <div className="cms-action-btns">
                  <button
                    type="button"
                    className={`cms-btn cms-btn-sm ${
                      item.featured ? "cms-btn-gold" : ""
                    }`}
                    style={{ flex: 1 }}
                    onClick={() => toggleFeatured(item)}
                    title={
                      item.featured
                        ? "Remove from homepage preview"
                        : "Pin to homepage preview"
                    }
                  >
                    <Star size={13} /> {item.featured ? "Featured" : "Feature"}
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm"
                    aria-label={`Edit ${item.title}`}
                    onClick={() =>
                      setForm({
                        id: item.id,
                        title: item.title,
                        caption: item.caption,
                        category: item.category,
                        image_url: item.image_url,
                        aspect: item.aspect,
                        featured: Boolean(item.featured),
                        sort_order: item.sort_order,
                        published: Boolean(item.published),
                      })
                    }
                  >
                    <Edit3 size={13} />
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm"
                    aria-label={
                      item.published ? "Move to draft" : "Publish image"
                    }
                    onClick={() => togglePublished(item)}
                  >
                    {item.published ? <Eye size={13} /> : <EyeOff size={13} />}
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm cms-btn-danger"
                    aria-label={`Delete ${item.title}`}
                    onClick={() => handleDelete(item.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
