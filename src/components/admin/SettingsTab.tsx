"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2, Upload } from "lucide-react";
import SocialIconSvg, { SOCIAL_ICON_OPTIONS } from "@/components/SocialIconSvg";
import type { SiteSettings, SocialIconKey, SocialLink } from "@/lib/types";

interface Props {
  settings: SiteSettings;
  onSettingsChange: (next: SiteSettings) => void;
  notify: (msg: string) => void;
}

export default function SettingsTab({
  settings,
  onSettingsChange,
  notify,
}: Props) {
  const [draft, setDraft] = useState<SiteSettings>(settings);
  const [rolesText, setRolesText] = useState(settings.hero_roles.join(", "));
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);

  const handleLogoUpload = async (file: File) => {
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "brand");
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
        setDraft((prev) => ({ ...prev, brand_logo_url: uploadedUrl }));
        // Immediately persist logo URL so navbar & favicon update right away
        const patchRes = await fetch("/api/admin/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ brand_logo_url: uploadedUrl }),
        });
        let patchJson: { settings?: SiteSettings } = {};
        try {
          patchJson = (await patchRes.json()) as { settings?: SiteSettings };
        } catch {
          // Non-JSON response
        }
        if (patchRes.ok && patchJson.settings) {
          onSettingsChange(patchJson.settings);
          setDraft(patchJson.settings);
          document
            .querySelectorAll<HTMLLinkElement>('link[rel*="icon"]')
            .forEach((link) => {
              link.href = uploadedUrl;
            });
          notify("Logo uploaded & applied as favicon");
        } else {
          notify("Logo uploaded — click Save All Site Settings to apply as favicon");
        }
      } else {
        notify(
          res.status === 413
            ? json.error || "Image is too large for server limit (max 20MB)."
            : json.error || `Logo upload failed (HTTP ${res.status})`
        );
      }
    } catch {
      notify("Network error while uploading logo.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const socialLinks = draft.social_links || [];

  const updateSocialLinks = (nextLinks: SocialLink[]) => {
    setDraft({ ...draft, social_links: nextLinks });
  };

  const addSocialLink = (presetIcon: SocialIconKey = "globe") => {
    const meta = SOCIAL_ICON_OPTIONS.find((o) => o.key === presetIcon);
    const nextItem: SocialLink = {
      id: `social-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: meta?.label || "Website",
      url: "",
      icon: presetIcon,
      enabled: true,
      placement: "both",
    };
    updateSocialLinks([...socialLinks, nextItem]);
  };

  const updateSocialItem = (index: number, patch: Partial<SocialLink>) => {
    const next = socialLinks.map((item, i) =>
      i === index ? { ...item, ...patch } : item
    );
    updateSocialLinks(next);
  };

  const moveSocialItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= socialLinks.length) return;
    const next = [...socialLinks];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updateSocialLinks(next);
  };

  const removeSocialItem = (index: number) => {
    updateSocialLinks(socialLinks.filter((_, i) => i !== index));
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: SiteSettings = {
        ...draft,
        hero_roles: rolesText
          .split(",")
          .map((r) => r.trim())
          .filter(Boolean),
      };
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        settings?: SiteSettings;
        error?: string;
      };
      if (res.ok && json.settings) {
        onSettingsChange(json.settings);
        setDraft(json.settings);
        const iconUrl = json.settings.brand_logo_url?.trim() || `/api/favicon?t=${Date.now()}`;
        document
          .querySelectorAll<HTMLLinkElement>('link[rel*="icon"]')
          .forEach((link) => {
            link.href = iconUrl;
          });
        notify("Site settings saved");
      } else {
        notify(json.error || "Could not save settings");
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwSaving(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok) {
        setCurrentPassword("");
        setNewPassword("");
        notify("Admin password updated");
      } else {
        notify(json.error || "Could not change password");
      }
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div>
      <form onSubmit={handleSaveSettings}>
        {/* Hero Copy */}
        <div className="cms-panel">
          <div className="cms-panel-head">
            <div>
              <h2>Hero Typography & Brand</h2>
              <p>Controls the top navigation and left hero copy.</p>
            </div>
          </div>

          <div className="cms-field">
            <label>Brand Logo &amp; Browser Favicon</label>
            <div className="cms-upload-card">
              <div className="cms-upload-thumb">
                {draft.brand_logo_url ? (
                  <img src={draft.brand_logo_url} alt="Brand logo preview" />
                ) : (
                  <span style={{ fontFamily: "Georgia, serif", fontSize: 22, color: "#ffda8a" }}>
                    {draft.brand_mark || "A"}
                  </span>
                )}
              </div>
              <div className="cms-upload-fields">
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <input
                    style={{ flex: 1, minWidth: 200 }}
                    value={draft.brand_logo_url || ""}
                    onChange={(e) =>
                      setDraft({ ...draft, brand_logo_url: e.target.value })
                    }
                    placeholder="/uploads/logo.png (leave blank for A monogram)"
                  />
                  <label className="cms-btn" style={{ margin: 0 }}>
                    <Upload size={14} />
                    {uploadingLogo ? "Uploading..." : "Upload Logo"}
                    <input
                      type="file"
                      accept="image/png,image/webp,image/svg+xml,image/x-icon,image/jpeg,image/gif"
                      style={{ display: "none" }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (f) handleLogoUpload(f);
                      }}
                    />
                  </label>
                  {draft.brand_logo_url && (
                    <button
                      type="button"
                      className="cms-btn cms-btn-danger"
                      onClick={() => setDraft({ ...draft, brand_logo_url: "" })}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <p className="cms-upload-hint">
                  Automatically used in your navbar, Studio CMS, and as your website&apos;s browser favicon &amp; Apple touch icon (square PNG, SVG, WebP, or ICO recommended).
                </p>
              </div>
            </div>
          </div>

          <div className="cms-grid-2">
            <div className="cms-field">
              <label>Brand Name</label>
              <input
                value={draft.brand_name}
                onChange={(e) =>
                  setDraft({ ...draft, brand_name: e.target.value })
                }
              />
            </div>
            <div className="cms-field">
              <label>Eyebrow Label</label>
              <input
                value={draft.hero_eyebrow}
                onChange={(e) =>
                  setDraft({ ...draft, hero_eyebrow: e.target.value })
                }
              />
            </div>
          </div>

          <div className="cms-grid-2">
            <div className="cms-field">
              <label>Hero First Line</label>
              <input
                value={draft.hero_first_name}
                onChange={(e) =>
                  setDraft({ ...draft, hero_first_name: e.target.value })
                }
              />
            </div>
            <div className="cms-field">
              <label>Hero Gold Highlight Line</label>
              <input
                value={draft.hero_last_name}
                onChange={(e) =>
                  setDraft({ ...draft, hero_last_name: e.target.value })
                }
              />
            </div>
          </div>

          <div className="cms-field">
            <label>Roles (comma separated)</label>
            <input
              value={rolesText}
              onChange={(e) => setRolesText(e.target.value)}
            />
          </div>

          <div className="cms-field">
            <label>Hero Intro Paragraph</label>
            <textarea
              value={draft.hero_intro}
              onChange={(e) =>
                setDraft({ ...draft, hero_intro: e.target.value })
              }
            />
          </div>

          <div className="cms-grid-2">
            <div className="cms-field">
              <label>Primary CTA Button</label>
              <input
                value={draft.hero_primary_cta}
                onChange={(e) =>
                  setDraft({ ...draft, hero_primary_cta: e.target.value })
                }
              />
            </div>
            <div className="cms-field">
              <label>Secondary CTA Button</label>
              <input
                value={draft.hero_secondary_cta}
                onChange={(e) =>
                  setDraft({ ...draft, hero_secondary_cta: e.target.value })
                }
              />
            </div>
          </div>
        </div>

        {/* Selected Work Section Copy */}
        <div className="cms-panel">
          <div className="cms-panel-head">
            <div>
              <h2>Selected Work Section</h2>
              <p>Heading and intro above the 3D floating project showcase.</p>
            </div>
          </div>
          <div className="cms-grid-2">
            <div className="cms-field">
              <label>Work Eyebrow</label>
              <input
                value={draft.work_eyebrow}
                onChange={(e) =>
                  setDraft({ ...draft, work_eyebrow: e.target.value })
                }
              />
            </div>
            <div className="cms-field">
              <label>Work Heading</label>
              <input
                value={draft.work_heading}
                onChange={(e) =>
                  setDraft({ ...draft, work_heading: e.target.value })
                }
              />
            </div>
          </div>
          <div className="cms-field">
            <label>Work Intro</label>
            <textarea
              value={draft.work_intro}
              onChange={(e) =>
                setDraft({ ...draft, work_intro: e.target.value })
              }
            />
          </div>
        </div>

        {/* About Section */}
        <div className="cms-panel">
          <div className="cms-panel-head">
            <div>
              <h2>About & Philosophy</h2>
              <p>Edit your story and core studio values.</p>
            </div>
          </div>

          <div className="cms-grid-2">
            <div className="cms-field">
              <label>About Eyebrow</label>
              <input
                value={draft.about_eyebrow}
                onChange={(e) =>
                  setDraft({ ...draft, about_eyebrow: e.target.value })
                }
              />
            </div>
            <div className="cms-field">
              <label>About Heading</label>
              <input
                value={draft.about_heading}
                onChange={(e) =>
                  setDraft({ ...draft, about_heading: e.target.value })
                }
              />
            </div>
          </div>

          <div className="cms-field">
            <label>Bio (separate paragraphs with a blank line)</label>
            <textarea
              style={{ minHeight: 130 }}
              value={draft.about_bio}
              onChange={(e) =>
                setDraft({ ...draft, about_bio: e.target.value })
              }
            />
          </div>
        </div>

        {/* Contact & Socials */}
        <div className="cms-panel">
          <div className="cms-panel-head">
            <div>
              <h2>Contact, Availability & Social Links</h2>
              <p>Shown across the Hero and Contact sections.</p>
            </div>
          </div>

          <div className="cms-grid-2">
            <div className="cms-field">
              <label>Public Email</label>
              <input
                value={draft.contact_email}
                onChange={(e) =>
                  setDraft({ ...draft, contact_email: e.target.value })
                }
              />
            </div>
            <div className="cms-field">
              <label>Location Text</label>
              <input
                value={draft.contact_location}
                onChange={(e) =>
                  setDraft({ ...draft, contact_location: e.target.value })
                }
              />
            </div>
          </div>

          <div className="cms-grid-2">
            <div className="cms-field">
              <label>Availability Badge Label</label>
              <input
                value={draft.availability_text}
                onChange={(e) =>
                  setDraft({ ...draft, availability_text: e.target.value })
                }
              />
            </div>
            <div className="cms-field">
              <label>Availability Status</label>
              <div className="cms-pill-row">
                <button
                  type="button"
                  className={`cms-chip ${
                    draft.availability_open ? "is-active" : ""
                  }`}
                  onClick={() => setDraft({ ...draft, availability_open: 1 })}
                >
                  Open (Green dot)
                </button>
                <button
                  type="button"
                  className={`cms-chip ${
                    !draft.availability_open ? "is-active" : ""
                  }`}
                  onClick={() => setDraft({ ...draft, availability_open: 0 })}
                >
                  Limited / Booked (Gold dot)
                </button>
              </div>
            </div>
          </div>

          {/* Customizable Social Links Manager */}
          <div className="cms-social-manager">
            <div className="cms-social-manager-head">
              <div>
                <h3 style={{ margin: 0, font: "500 17px/1.2 Georgia, serif" }}>
                  Social Links ({socialLinks.filter((s) => s.enabled && s.url.trim()).length} active)
                </h3>
                <p style={{ margin: "4px 0 0", fontSize: 12, color: "rgba(247,243,236,.55)" }}>
                  Add any platform, reorder icons, hide without deleting, or control Hero vs. Contact visibility.
                </p>
              </div>
              <button
                type="button"
                className="cms-btn cms-btn-sm cms-btn-gold"
                onClick={() => addSocialLink("globe")}
              >
                <Plus size={13} /> Add Social Link
              </button>
            </div>

            <div className="cms-social-quick-add">
              <span>Quick add:</span>
              {(["whatsapp", "x", "facebook", "telegram", "youtube", "tiktok", "dribbble", "email"] as SocialIconKey[]).map(
                (iconKey) => {
                  const opt = SOCIAL_ICON_OPTIONS.find((o) => o.key === iconKey)!;
                  return (
                    <button
                      key={iconKey}
                      type="button"
                      className="cms-chip cms-chip-sm"
                      onClick={() => addSocialLink(iconKey)}
                    >
                      + {opt.label}
                    </button>
                  );
                }
              )}
            </div>

            {socialLinks.length === 0 ? (
              <p style={{ fontSize: 12, color: "rgba(247,243,236,.5)", margin: "10px 0 0" }}>
                No social links configured. Click “Add Social Link” or a quick-add platform above.
              </p>
            ) : (
              <div className="cms-social-list">
                {socialLinks.map((item, idx) => {
                  const iconMeta = SOCIAL_ICON_OPTIONS.find(
                    (o) => o.key === item.icon
                  );
                  return (
                    <div
                      key={item.id}
                      className={`cms-social-row ${item.enabled ? "" : "is-hidden-link"}`}
                    >
                      <div className="cms-social-preview-circle" title={item.label}>
                        <SocialIconSvg icon={item.icon} />
                      </div>

                      <select
                        aria-label="Platform icon"
                        value={item.icon}
                        onChange={(e) => {
                          const nextIcon = e.target.value as SocialIconKey;
                          const prevMeta = SOCIAL_ICON_OPTIONS.find(
                            (o) => o.key === item.icon
                          );
                          const nextMeta = SOCIAL_ICON_OPTIONS.find(
                            (o) => o.key === nextIcon
                          );
                          const shouldUpdateLabel =
                            !item.label || item.label === prevMeta?.label;
                          updateSocialItem(idx, {
                            icon: nextIcon,
                            ...(shouldUpdateLabel && nextMeta
                              ? { label: nextMeta.label }
                              : {}),
                          });
                        }}
                      >
                        {SOCIAL_ICON_OPTIONS.map((opt) => (
                          <option key={opt.key} value={opt.key}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <input
                        aria-label="Social link label"
                        value={item.label}
                        placeholder="Label"
                        onChange={(e) =>
                          updateSocialItem(idx, { label: e.target.value })
                        }
                      />

                      <input
                        aria-label="Social link URL"
                        value={item.url}
                        placeholder={iconMeta?.placeholder || "https://..."}
                        onChange={(e) =>
                          updateSocialItem(idx, { url: e.target.value })
                        }
                      />

                      <select
                        aria-label="Display placement"
                        value={item.placement}
                        onChange={(e) =>
                          updateSocialItem(idx, {
                            placement: e.target.value as SocialLink["placement"],
                          })
                        }
                      >
                        <option value="both">Hero & Contact</option>
                        <option value="hero">Hero Only</option>
                        <option value="contact">Contact Only</option>
                      </select>

                      <div className="cms-social-row-actions">
                        <button
                          type="button"
                          className="cms-btn cms-btn-sm"
                          disabled={idx === 0}
                          aria-label={`Move ${item.label} up`}
                          onClick={() => moveSocialItem(idx, -1)}
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          className="cms-btn cms-btn-sm"
                          disabled={idx === socialLinks.length - 1}
                          aria-label={`Move ${item.label} down`}
                          onClick={() => moveSocialItem(idx, 1)}
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          className="cms-btn cms-btn-sm"
                          aria-label={item.enabled ? `Hide ${item.label}` : `Show ${item.label}`}
                          title={item.enabled ? "Hide link" : "Show link"}
                          onClick={() =>
                            updateSocialItem(idx, { enabled: !item.enabled })
                          }
                        >
                          {item.enabled ? <Eye size={13} /> : <EyeOff size={13} />}
                        </button>
                        <button
                          type="button"
                          className="cms-btn cms-btn-sm cms-btn-danger"
                          aria-label={`Remove ${item.label}`}
                          onClick={() => removeSocialItem(idx)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="cms-grid-2">
            <div className="cms-field">
              <label>Footer Title</label>
              <input
                value={draft.footer_name}
                onChange={(e) =>
                  setDraft({ ...draft, footer_name: e.target.value })
                }
              />
            </div>
            <div className="cms-field">
              <label>Footer Tagline</label>
              <input
                value={draft.footer_tagline}
                onChange={(e) =>
                  setDraft({ ...draft, footer_tagline: e.target.value })
                }
              />
            </div>
          </div>

          <div className="cms-field">
            <label>Footer Note</label>
            <input
              value={draft.footer_note}
              onChange={(e) =>
                setDraft({ ...draft, footer_note: e.target.value })
              }
            />
          </div>

          <button
            type="submit"
            className="cms-btn cms-btn-gold"
            disabled={saving}
          >
            {saving ? "Saving..." : "Save All Site Settings"}
          </button>
        </div>
      </form>

      {/* Change Admin Password */}
      <div className="cms-panel">
        <div className="cms-panel-head">
          <div>
            <h2>CMS Security</h2>
            <p>Update your Studio CMS password.</p>
          </div>
        </div>
        <form onSubmit={handlePasswordChange}>
          <div className="cms-grid-2">
            <div className="cms-field">
              <label>Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="cms-field">
              <label>New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={6}
                required
              />
            </div>
          </div>
          <button type="submit" className="cms-btn" disabled={pwSaving}>
            {pwSaving ? "Updating..." : "Update Password"}
          </button>
        </form>
      </div>
    </div>
  );
}
