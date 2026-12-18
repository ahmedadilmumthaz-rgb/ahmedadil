"use client";

import { useRef, useState } from "react";
import { Move, RotateCcw, Sparkles, Upload, X } from "lucide-react";
import type { HeroAction } from "@/lib/types";

export interface ActionFormData {
  id: number;
  name: string;
  slug: string;
  badge: string;
  caption: string;
  description: string;
  image_url: string;
  image_position: string;
  offset_x: number;
  offset_y: number;
  scale: number;
  default_duration_minutes: number | null;
  accent_color: string;
}

interface Props {
  initialForm: ActionFormData;
  backdropSrc: string;
  locationLabel: string;
  onClose: () => void;
  onSave: (data: ActionFormData) => Promise<void>;
  onImageLinked?: (updated: HeroAction) => void;
  notify: (msg: string) => void;
}

const ANCHORS: { value: string; label: string }[] = [
  { value: "top left", label: "TL" },
  { value: "top center", label: "TC" },
  { value: "top right", label: "TR" },
  { value: "center left", label: "CL" },
  { value: "center center", label: "C" },
  { value: "center right", label: "CR" },
  { value: "bottom left", label: "BL" },
  { value: "bottom center", label: "BC" },
  { value: "bottom right", label: "BR" },
];

const ACCENT_SWATCHES = [
  "#f0b744",
  "#5fc1ff",
  "#f4a261",
  "#34d399",
  "#a78bfa",
  "#fb7185",
  "#38bdf8",
];

const DURATION_PRESETS: { value: number | null; label: string }[] = [
  { value: null, label: "Permanent" },
  { value: 30, label: "30m" },
  { value: 45, label: "45m" },
  { value: 60, label: "1h" },
  { value: 90, label: "90m" },
  { value: 180, label: "3h" },
];

const LIFESTYLE_PRESETS = [
  {
    name: "Morning Swim / Freediving",
    badge: "In Water",
    caption: "Saltwater reset",
    accent_color: "#38bdf8",
    default_duration_minutes: 60,
    description: "Morning ocean swim or freediving session in the lagoon.",
  },
  {
    name: "Deep Focus / Reading",
    badge: "Focused",
    caption: "Sharpening the saw",
    accent_color: "#a78bfa",
    default_duration_minutes: 60,
    description: "Uninterrupted deep reading, strategy, and research block.",
  },
  {
    name: "Shooting Content / Studio",
    badge: "Creating",
    caption: "Capturing the process",
    accent_color: "#fb7185",
    default_duration_minutes: 90,
    description: "Filming, photographing, or crafting studio visuals.",
  },
  {
    name: "Sunset / Offline",
    badge: "Offline",
    caption: "Unplugged in paradise",
    accent_color: "#f4a261",
    default_duration_minutes: 60,
    description: "Stepping away from screens during golden hour.",
  },
  {
    name: "Travel / Transit",
    badge: "En Route",
    caption: "Between islands & ideas",
    accent_color: "#5fc1ff",
    default_duration_minutes: 120,
    description: "On a speedboat, seaplane, or flight between destinations.",
  },
  {
    name: "Recovery / Sleep",
    badge: "Recharging",
    caption: "Recharging for tomorrow",
    accent_color: "#818cf8",
    default_duration_minutes: 480,
    description: "Offline overnight — back in the morning.",
  },
];

const MAX_BADGE_LEN = 16;

export default function ActionEditorModal({
  initialForm,
  backdropSrc,
  locationLabel,
  onClose,
  onSave,
  onImageLinked,
  notify,
}: Props) {
  const [form, setForm] = useState<ActionFormData>(initialForm);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewBroken, setPreviewBroken] = useState(false);
  const [saving, setSaving] = useState(false);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const isEdit = form.id > 0;
  const badgeLen = form.badge.length;

  const handleUpload = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "characters");
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      let json: { url?: string; error?: string } = {};
      try {
        json = (await res.json()) as { url?: string; error?: string };
      } catch {
        // Non-JSON response (e.g. Nginx 413 Request Entity Too Large or 502)
      }
      if (res.ok && json.url) {
        const uploadedUrl = json.url;
        setPreviewBroken(false);
        setForm((prev) => ({ ...prev, image_url: uploadedUrl }));

        if (form.id > 0) {
          // Immediately persist the new artwork to this existing action so it stays linked
          // even if the user closes the modal without clicking Save Action Changes.
          const patchRes = await fetch(`/api/admin/actions/${form.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ image_url: uploadedUrl }),
          });
          let patchJson: { action?: HeroAction; error?: string } = {};
          try {
            patchJson = (await patchRes.json()) as {
              action?: HeroAction;
              error?: string;
            };
          } catch {
            // Non-JSON response
          }
          if (patchRes.ok && patchJson.action) {
            onImageLinked?.(patchJson.action);
            notify("Artwork uploaded & saved to action");
          } else {
            const msg =
              patchJson.error ||
              "Artwork uploaded — click Save Action Changes to link it.";
            setUploadError(msg);
            notify(msg);
          }
        } else {
          notify("Artwork uploaded — click Create Action to save");
        }
      } else {
        const msg =
          res.status === 413
            ? json.error || "Image is too large for server limit (max 20MB)."
            : json.error || `Upload failed (HTTP ${res.status})`;
        setUploadError(msg);
        notify(msg);
      }
    } catch {
      const msg = "Network error while uploading image.";
      setUploadError(msg);
      notify(msg);
    } finally {
      setUploading(false);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: form.offset_x,
      origY: form.offset_y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    // Preview box is ~0.45x hero scale, amplify drag slightly for 1:1 feel
    const dx = Math.round((e.clientX - dragRef.current.startX) * 1.4);
    const dy = Math.round((e.clientY - dragRef.current.startY) * 1.4);
    const nextX = Math.max(-120, Math.min(120, dragRef.current.origX + dx));
    const nextY = Math.max(-120, Math.min(120, dragRef.current.origY + dy));
    setForm((prev) => ({ ...prev, offset_x: nextX, offset_y: nextY }));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
    } finally {
      setSaving(false);
    }
  };

  const anchorJustify = form.image_position.includes("left")
    ? "flex-start"
    : form.image_position.includes("right")
      ? "flex-end"
      : "center";
  const anchorAlign = form.image_position.includes("top")
    ? "flex-start"
    : form.image_position.includes("bottom")
      ? "flex-end"
      : "center";

  return (
    <div
      className="cms-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? `Edit Action: ${form.name}` : "Create New Action"}
      onClick={onClose}
    >
      <div
        className="cms-modal-panel"
        style={{ "--action-accent": form.accent_color } as React.CSSProperties}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cms-modal-head">
          <div>
            <p className="cms-eyebrow" style={{ color: "var(--action-accent)" }}>
              {isEdit ? "Edit Character Action" : "New Character Action"}
            </p>
            <h2>{isEdit ? form.name : "Create Real-Life Action"}</h2>
          </div>
          <button
            type="button"
            className="cms-icon-close"
            aria-label="Close action editor"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        {/* 1-Click Maldives Lifestyle Presets when creating */}
        {!isEdit && (
          <div className="cms-presets-bar">
            <span className="cms-presets-label">
              <Sparkles size={12} /> Quick Lifestyle Presets:
            </span>
            <div className="cms-pill-row">
              {LIFESTYLE_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  className="cms-chip cms-chip-sm"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      name: preset.name,
                      badge: preset.badge,
                      caption: preset.caption,
                      description: preset.description,
                      accent_color: preset.accent_color,
                      default_duration_minutes: preset.default_duration_minutes,
                    }))
                  }
                >
                  {preset.badge}
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="cms-modal-body">
          {/* Interactive Drag-to-Position Mini Hero Preview */}
          <div className="cms-drag-preview-section">
            <div className="cms-drag-preview-head">
              <span>
                <Move size={13} /> Interactive Hero Framing — Drag character to
                reposition
              </span>
              <span className="cms-drag-coords">
                X {form.offset_x >= 0 ? `+${form.offset_x}` : form.offset_x}px ·
                Y {form.offset_y >= 0 ? `+${form.offset_y}` : form.offset_y}px ·{" "}
                {form.scale.toFixed(2)}×
              </span>
            </div>

            <div
              className="cms-mini-stage"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              <img
                src={backdropSrc}
                alt="Backdrop preview"
                className="cms-mini-stage-bg"
                draggable={false}
              />
              <div className="cms-mini-stage-scrim" />

              {/* Simulated left hero typography & top live pill */}
              <div className="cms-mini-stage-ui">
                <div className="cms-mini-pill">
                  <span
                    className="cms-mini-dot"
                    style={{
                      background: form.accent_color,
                      boxShadow: `0 0 10px ${form.accent_color}`,
                    }}
                  />
                  <span style={{ color: form.accent_color, fontWeight: 700 }}>
                    {form.badge || "BADGE"}
                  </span>
                  <span style={{ opacity: 0.4 }}>·</span>
                  <span>{form.caption || "Hero status caption"}</span>
                  <span style={{ opacity: 0.4 }}>·</span>
                  <span style={{ opacity: 0.7 }}>{locationLabel}</span>
                </div>

                <div className="cms-mini-typo">
                  <small style={{ color: form.accent_color }}>
                    ACTIVE HERO SCENE
                  </small>
                  <strong>
                    Ahmed
                    <br />
                    <span>Adil.</span>
                  </strong>
                </div>
              </div>

              {/* Draggable transparent character cutout */}
              <div
                className="cms-mini-char-box"
                style={{
                  justifyContent: anchorJustify,
                  alignItems: anchorAlign,
                }}
              >
                {form.image_url ? (
                  <img
                    src={form.image_url}
                    alt={form.name || "Character preview"}
                    draggable={false}
                    style={{
                      objectPosition: form.image_position || "bottom center",
                      transform: `translate(${Math.round(
                        form.offset_x * 0.45
                      )}px, ${Math.round(form.offset_y * 0.45)}px) scale(${
                        form.scale
                      })`,
                      transformOrigin: form.image_position || "bottom center",
                    }}
                  />
                ) : (
                  <div className="cms-mini-char-empty">
                    Upload or paste a transparent PNG below
                  </div>
                )}
              </div>
            </div>

            {/* 3x3 Anchor Grid + Scale & Offset Sliders */}
            <div className="cms-framing-controls">
              <div className="cms-anchor-wrap">
                <span className="cms-sub-label">Anchor Point</span>
                <div className="cms-anchor-grid" role="group" aria-label="Focal anchor">
                  {ANCHORS.map((a) => (
                    <button
                      key={a.value}
                      type="button"
                      title={a.value}
                      className={`cms-anchor-cell ${
                        form.image_position === a.value ? "is-selected" : ""
                      }`}
                      onClick={() =>
                        setForm({ ...form, image_position: a.value })
                      }
                    >
                      <span />
                    </button>
                  ))}
                </div>
              </div>

              <div className="cms-sliders-wrap">
                <div className="cms-slider-row">
                  <label>Scale ({form.scale.toFixed(2)}×)</label>
                  <input
                    type="range"
                    min="0.65"
                    max="1.45"
                    step="0.02"
                    value={form.scale}
                    onChange={(e) =>
                      setForm({ ...form, scale: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="cms-slider-row">
                  <label>Horizontal Offset ({form.offset_x}px)</label>
                  <input
                    type="range"
                    min="-120"
                    max="120"
                    step="2"
                    value={form.offset_x}
                    onChange={(e) =>
                      setForm({ ...form, offset_x: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="cms-slider-row">
                  <label>Vertical Offset ({form.offset_y}px)</label>
                  <input
                    type="range"
                    min="-120"
                    max="120"
                    step="2"
                    value={form.offset_y}
                    onChange={(e) =>
                      setForm({ ...form, offset_y: Number(e.target.value) })
                    }
                  />
                </div>
              </div>

              <button
                type="button"
                className="cms-btn cms-btn-sm"
                style={{ alignSelf: "flex-end" }}
                onClick={() =>
                  setForm({
                    ...form,
                    image_position: "bottom center",
                    offset_x: 0,
                    offset_y: 0,
                    scale: 1.0,
                  })
                }
              >
                <RotateCcw size={12} /> Reset
              </button>
            </div>
          </div>

          {/* Core Action Fields */}
          <div className="cms-grid-2">
            <div className="cms-field">
              <label>Action Title</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Dreaming & Planning"
                required
              />
            </div>

            <div className="cms-field">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <label>Short Status Badge</label>
                <span
                  className={`cms-char-counter ${
                    badgeLen >= MAX_BADGE_LEN - 2 ? "is-near" : ""
                  }`}
                >
                  {badgeLen} / {MAX_BADGE_LEN}
                </span>
              </div>
              <input
                value={form.badge}
                maxLength={MAX_BADGE_LEN}
                onChange={(e) =>
                  setForm({
                    ...form,
                    badge: e.target.value.slice(0, MAX_BADGE_LEN),
                  })
                }
                placeholder="e.g. Planning"
                required
              />
            </div>
          </div>

          <div className="cms-grid-2">
            <div className="cms-field">
              <label>Default Hero Caption</label>
              <input
                value={form.caption}
                onChange={(e) => setForm({ ...form, caption: e.target.value })}
                placeholder="e.g. Ideas into experiences"
                required
              />
            </div>

            <div className="cms-field">
              <label>Accent Color (Dot, Pill Border, Glow & Eyebrow)</label>
              <div className="cms-accent-picker">
                <input
                  type="color"
                  value={form.accent_color}
                  onChange={(e) =>
                    setForm({ ...form, accent_color: e.target.value })
                  }
                  className="cms-color-input"
                />
                <div className="cms-swatches">
                  {ACCENT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Select accent ${hex}`}
                      className={`cms-swatch ${
                        form.accent_color.toLowerCase() === hex
                          ? "is-selected"
                          : ""
                      }`}
                      style={{ background: hex }}
                      onClick={() => setForm({ ...form, accent_color: hex })}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Upload UX with Transparent Thumbnail Preview & Specs */}
          <div className="cms-field">
            <label>Character Artwork (Transparent Cutout)</label>
            <div className="cms-upload-card">
              <div className="cms-upload-thumb">
                {form.image_url ? (
                  <img
                    src={form.image_url}
                    alt="Cutout thumbnail"
                    onLoad={() => setPreviewBroken(false)}
                    onError={() => setPreviewBroken(true)}
                  />
                ) : (
                  <span>PNG</span>
                )}
              </div>
              <div className="cms-upload-fields">
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <input
                    style={{ flex: 1, minWidth: 200 }}
                    value={form.image_url}
                    onChange={(e) => {
                      setPreviewBroken(false);
                      setForm({ ...form, image_url: e.target.value });
                    }}
                    placeholder="/images/characters/planning.png"
                    required
                  />
                  <label className="cms-btn" style={{ margin: 0 }}>
                    <Upload size={14} />
                    {uploading ? "Uploading..." : "Upload Cutout"}
                    <input
                      type="file"
                      accept="image/png,image/webp,image/jpeg,image/gif,image/avif,.png,.webp,.jpg,.jpeg,.gif,.avif"
                      style={{ display: "none" }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (f) handleUpload(f);
                      }}
                    />
                  </label>
                </div>
                {uploadError && (
                  <p
                    className="cms-upload-hint"
                    style={{ color: "#fda4af", marginTop: 6 }}
                  >
                    {uploadError}
                  </p>
                )}
                {!uploadError && previewBroken && form.image_url && (
                  <p
                    className="cms-upload-hint"
                    style={{ color: "#fda4af", marginTop: 6 }}
                  >
                    Preview could not load from {form.image_url}. Check that the
                    image URL is reachable on this server.
                  </p>
                )}
                <p className="cms-upload-hint">
                  Recommended: Transparent PNG or WebP (up to 20MB) · ~1200px
                  height · cropped tightly with bottom margin
                </p>
              </div>
            </div>
          </div>

          {/* Default Auto-Revert Timer */}
          <div className="cms-field">
            <label>
              Default Auto-Revert Timer (for short-lived actions like Coffee or
              Football)
            </label>
            <div className="cms-pill-row">
              {DURATION_PRESETS.map((opt) => (
                <button
                  key={String(opt.value)}
                  type="button"
                  className={`cms-chip cms-chip-sm ${
                    form.default_duration_minutes === opt.value
                      ? "is-active"
                      : ""
                  }`}
                  onClick={() =>
                    setForm({ ...form, default_duration_minutes: opt.value })
                  }
                >
                  {opt.label}
                </button>
              ))}
              <input
                type="number"
                min="0"
                max="1440"
                placeholder="Custom min"
                value={form.default_duration_minutes ?? ""}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm({
                    ...form,
                    default_duration_minutes:
                      val === "" || Number(val) <= 0 ? null : Number(val),
                  });
                }}
                style={{ width: 112, padding: "6px 10px", fontSize: 12 }}
              />
            </div>
          </div>

          <div className="cms-field">
            <label>Internal Notes / Description</label>
            <textarea
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="When you use this character action"
            />
          </div>

          <div className="cms-modal-footer">
            <button type="button" className="cms-btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="cms-btn cms-btn-gold"
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : isEdit
                  ? "Save Action Changes"
                  : "Create Action"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
