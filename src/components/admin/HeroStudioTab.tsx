"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Clock,
  Cloud,
  CloudLightning,
  CloudRain,
  Copy,
  Crosshair,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Send,
  Smartphone,
  Sun,
  Trash2,
  Webhook,
} from "lucide-react";
import Link from "next/link";
import { resolveBackdropSrc } from "@/lib/backdrops";
import { fetchClientLiveWeather } from "@/lib/weather-client";
import ActionEditorModal, { type ActionFormData } from "./ActionEditorModal";
import type {
  HeroAction,
  HeroState,
  ManualTimeOfDay,
  WeatherCondition,
  WeatherMode,
  WeatherSnapshot,
} from "@/lib/types";

interface Props {
  heroState: HeroState;
  actions: HeroAction[];
  weather: WeatherSnapshot;
  onHeroStateChange: (next: HeroState, nextWeather: WeatherSnapshot) => void;
  onActionsChange: (next: HeroAction[]) => void;
  notify: (msg: string) => void;
}

const TIMES: { value: ManualTimeOfDay; label: string }[] = [
  { value: "auto", label: "Auto Clock" },
  { value: "dawn", label: "Dawn" },
  { value: "day", label: "Daylight" },
  { value: "sunset", label: "Golden Hour" },
  { value: "night", label: "Night" },
];

const WEATHERS: { value: WeatherCondition; label: string }[] = [
  { value: "clear", label: "Clear" },
  { value: "cloudy", label: "Cloudy" },
  { value: "rain", label: "Rain" },
  { value: "storm", label: "Storm" },
];

const QUICK_TIMERS: { value: number | null; label: string }[] = [
  { value: null, label: "Permanent" },
  { value: 30, label: "30m" },
  { value: 45, label: "45m" },
  { value: 60, label: "1h" },
  { value: 120, label: "2h" },
];

const EMPTY_FORM: ActionFormData = {
  id: 0,
  name: "",
  slug: "",
  badge: "",
  caption: "",
  description: "",
  image_url: "",
  image_position: "bottom center",
  offset_x: 0,
  offset_y: 0,
  scale: 1.0,
  default_duration_minutes: null,
  accent_color: "#f0b744",
};

function formatRemaining(expiresAt: string, nowMs: number): string | null {
  if (!expiresAt) return null;
  const diff = Date.parse(expiresAt) - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return "Reverting shortly…";
  const mins = Math.ceil(diff / 60_000);
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m left` : `${h}h left`;
  }
  return `${mins}m left`;
}

export default function HeroStudioTab({
  heroState,
  actions,
  weather,
  onHeroStateChange,
  onActionsChange,
  notify,
}: Props) {
  const [savingState, setSavingState] = useState(false);
  const [customCaption, setCustomCaption] = useState(heroState.custom_caption);
  const [locationName, setLocationName] = useState(heroState.location_name);
  const [latitude, setLatitude] = useState(String(heroState.latitude ?? 6.7151));
  const [longitude, setLongitude] = useState(
    String(heroState.longitude ?? 72.9468)
  );
  const [locatingGps, setLocatingGps] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [enquiryWebhookUrl, setEnquiryWebhookUrl] = useState(
    heroState.enquiry_webhook_url || ""
  );
  const [testingPush, setTestingPush] = useState(false);
  const [editingForm, setEditingForm] = useState<ActionFormData | null>(null);
  const [showToken, setShowToken] = useState(false);
  const [shortcutSlug, setShortcutSlug] = useState(
    actions[0]?.slug || "coding"
  );
  const [origin, setOrigin] = useState("https://yourdomain.com");
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    if (!heroState.action_expires_at) return;
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [heroState.action_expires_at]);

  // Keep coordinate inputs synced when heroState updates (e.g., after auto-geocode)
  useEffect(() => {
    setLatitude(String(heroState.latitude));
    setLongitude(String(heroState.longitude));
    setLocationName(heroState.location_name);
  }, [heroState.latitude, heroState.longitude, heroState.location_name]);

  // Fetch exact live weather from Open-Meteo in the browser if server returned fallback
  useEffect(() => {
    if (heroState.weather_mode !== "auto" || weather.source !== "fallback") {
      return;
    }
    let cancelled = false;
    fetchClientLiveWeather(
      heroState.latitude,
      heroState.longitude,
      heroState.location_name
    ).then((fresh) => {
      if (!cancelled && fresh) {
        onHeroStateChange(heroState, fresh);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    heroState,
    weather.source,
    onHeroStateChange,
  ]);

  const activeAction =
    actions.find((a) => a.id === heroState.active_action_id) ?? actions[0];
  const fallbackAction = actions.find(
    (a) => a.id === heroState.fallback_action_id
  );
  const accent = activeAction?.accent_color || "#f0b744";
  const remainingLabel = formatRemaining(heroState.action_expires_at, nowMs);

  const patchHeroState = async (
    patch: Partial<HeroState> & {
      duration_minutes?: number | null;
      apply_default_duration?: boolean;
    }
  ) => {
    setSavingState(true);
    try {
      const res = await fetch("/api/admin/hero", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = (await res.json()) as {
        heroState?: HeroState;
        weather?: WeatherSnapshot;
        error?: string;
      };
      if (res.ok && json.heroState && json.weather) {
        let resolvedWeather = json.weather;
        if (
          json.heroState.weather_mode === "auto" &&
          resolvedWeather.source === "fallback"
        ) {
          const clientFresh = await fetchClientLiveWeather(
            json.heroState.latitude,
            json.heroState.longitude,
            json.heroState.location_name
          );
          if (clientFresh) resolvedWeather = clientFresh;
        }
        onHeroStateChange(json.heroState, resolvedWeather);
        setNowMs(Date.now());
        notify("Live hero updated");
      } else {
        notify(json.error || "Could not update hero");
      }
    } finally {
      setSavingState(false);
    }
  };

  const handleSaveAction = async (formData: ActionFormData) => {
    const isEdit = formData.id > 0;
    const endpoint = isEdit
      ? `/api/admin/actions/${formData.id}`
      : "/api/admin/actions";
    const method = isEdit ? "PATCH" : "POST";

    const res = await fetch(endpoint, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });
    const json = (await res.json()) as { action?: HeroAction; error?: string };
    if (!res.ok || !json.action) {
      notify(json.error || "Failed to save action");
      return;
    }

    if (isEdit) {
      onActionsChange(
        actions.map((a) => (a.id === json.action!.id ? json.action! : a))
      );
      notify("Action updated");
    } else {
      onActionsChange([...actions, json.action]);
      notify("New character action created");
    }
    setEditingForm(null);
  };

  const handleDeleteAction = async (id: number) => {
    if (!confirm("Delete this character action?")) return;
    const res = await fetch(`/api/admin/actions/${id}`, { method: "DELETE" });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok) {
      notify(json.error || "Could not delete action");
      return;
    }
    const nextActions = actions.filter((a) => a.id !== id);
    onActionsChange(nextActions);
    notify("Action removed");
  };

  const handleRotateToken = async () => {
    if (
      !confirm(
        "Rotate your secret webhook token? Existing iOS Shortcuts or webhooks will need the new token."
      )
    ) {
      return;
    }
    const res = await fetch("/api/admin/webhook/rotate", { method: "POST" });
    const json = (await res.json()) as { heroState?: HeroState };
    if (res.ok && json.heroState) {
      onHeroStateChange(json.heroState, weather);
      notify("Webhook token rotated");
    }
  };

  const handleLookupLocation = async () => {
    if (!locationName.trim()) return;
    setGeocoding(true);
    try {
      const res = await fetch(
        `/api/admin/geocode?q=${encodeURIComponent(locationName.trim())}`
      );
      const json = (await res.json()) as {
        place?: { name: string; latitude: number; longitude: number };
        error?: string;
      };
      if (res.ok && json.place) {
        setLocationName(json.place.name);
        setLatitude(String(json.place.latitude));
        setLongitude(String(json.place.longitude));
        await patchHeroState({
          location_name: json.place.name,
          latitude: json.place.latitude,
          longitude: json.place.longitude,
        });
        notify(
          `Resolved ${json.place.name} (${json.place.latitude}, ${json.place.longitude})`
        );
      } else {
        // Browser direct geocode fallback (works even if local server has restricted outbound net)
        const direct = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
            locationName.split(",")[0].trim()
          )}&count=3&language=en&format=json`
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        const hit = direct?.results?.[0];
        if (hit) {
          const lat = Number(hit.latitude.toFixed(4));
          const lon = Number(hit.longitude.toFixed(4));
          const label = hit.country ? `${hit.name}, ${hit.country}` : hit.name;
          setLocationName(label);
          setLatitude(String(lat));
          setLongitude(String(lon));
          await patchHeroState({
            location_name: label,
            latitude: lat,
            longitude: lon,
          });
          notify(`Resolved ${label} (${lat}, ${lon})`);
        } else {
          notify(json.error || "Location not found — enter Latitude & Longitude");
        }
      }
    } finally {
      setGeocoding(false);
    }
  };

  const handleUseMyGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      notify("Browser GPS is not available");
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lon = Number(pos.coords.longitude.toFixed(4));
        setLatitude(String(lat));
        setLongitude(String(lon));
        await patchHeroState({
          location_name: locationName.trim() || "My Location",
          latitude: lat,
          longitude: lon,
        });
        setLocatingGps(false);
        notify(`GPS locked to ${lat}, ${lon}`);
      },
      () => {
        setLocatingGps(false);
        notify("GPS permission denied — you can enter coordinates manually");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleTestPush = async () => {
    if (!enquiryWebhookUrl.trim()) {
      notify("Enter a push webhook URL first");
      return;
    }
    setTestingPush(true);
    try {
      const res = await fetch("/api/admin/push-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: enquiryWebhookUrl.trim() }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok) {
        notify("Test push notification delivered!");
      } else {
        notify(json.error || "Push test failed");
      }
    } finally {
      setTestingPush(false);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`${label} copied`);
    } catch {
      notify("Could not access clipboard");
    }
  };

  const backdropSrc = resolveBackdropSrc(weather.timeOfDay, weather.condition);
  const charFilter =
    weather.timeOfDay === "night"
      ? "brightness(0.78) contrast(1.06) drop-shadow(0 14px 28px rgba(2,8,24,.7))"
      : weather.timeOfDay === "sunset"
        ? "brightness(0.96) saturate(1.08) sepia(0.12) drop-shadow(0 14px 28px rgba(42,16,8,.55))"
        : "drop-shadow(0 14px 28px rgba(4,12,28,.45))";

  const tokenForDisplay = showToken
    ? heroState.webhook_token
    : heroState.webhook_token
      ? `${heroState.webhook_token.slice(0, 6)}••••••••••••••••••`
      : "";

  const shortcutUrl = `${origin}/api/action/live?token=${heroState.webhook_token}&action=${shortcutSlug}`;
  const curlSnippet = `curl -X POST "${origin}/api/action/live" \\\n  -H "Authorization: Bearer ${heroState.webhook_token}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"action":"${shortcutSlug}","durationMinutes":45}'`;
  const githubWebhookUrl = `${origin}/api/action/live?token=${heroState.webhook_token}`;

  return (
    <div style={{ "--action-accent": accent } as React.CSSProperties}>
      {/* Live Miniature Two-Layer Stage Preview with Full Accent Scope */}
      <div
        className="cms-hero-preview"
        style={{
          borderColor: `color-mix(in srgb, ${accent} 44%, transparent)`,
          boxShadow: `0 18px 54px rgba(0,0,0,.45), 0 0 36px color-mix(in srgb, ${accent} 14%, transparent)`,
        }}
      >
        <img
          src={backdropSrc}
          alt="Dynamic Maldives backdrop"
          className="cms-hero-preview-bg"
        />
        <div className="cms-hero-preview-scrim" />
        {activeAction && (
          <img
            src={activeAction.image_url}
            alt={activeAction.name}
            className="cms-hero-preview-char"
            style={{
              filter: charFilter,
              objectPosition: activeAction.image_position || "bottom center",
              transform: `translate(${Math.round(
                (activeAction.offset_x || 0) * 0.45
              )}px, ${Math.round(
                (activeAction.offset_y || 0) * 0.45
              )}px) scale(${activeAction.scale || 1})`,
              transformOrigin: activeAction.image_position || "bottom center",
            }}
          />
        )}
        <div className="cms-hero-preview-overlay">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "6px 12px",
                borderRadius: 999,
                background: "rgba(6,15,34,.72)",
                border: `1px solid color-mix(in srgb, ${accent} 55%, transparent)`,
                boxShadow: `0 0 18px color-mix(in srgb, ${accent} 20%, transparent)`,
                fontSize: 10,
                letterSpacing: ".16em",
                textTransform: "uppercase",
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  background: accent,
                  boxShadow: `0 0 10px ${accent}`,
                }}
              />
              <span>LIVE ON SITE ·</span>
              <strong style={{ color: accent }}>{activeAction?.badge}</strong>
              {remainingLabel && (
                <>
                  <span style={{ opacity: 0.4 }}>·</span>
                  <Clock size={11} style={{ color: accent }} />
                  <span style={{ opacity: 0.85 }}>{remainingLabel}</span>
                </>
              )}
            </span>

            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "6px 12px",
                borderRadius: 999,
                background: "rgba(6,15,34,.72)",
                border: "1px solid rgba(255,255,255,.16)",
                fontSize: 10,
                letterSpacing: ".14em",
                textTransform: "uppercase",
              }}
            >
              {weather.condition === "storm" ? (
                <CloudLightning size={13} />
              ) : weather.condition === "rain" ? (
                <CloudRain size={13} />
              ) : weather.condition === "cloudy" ? (
                <Cloud size={13} />
              ) : (
                <Sun size={13} />
              )}
              {weather.location} · {weather.temperatureC}°C · {weather.timeLabel}{" "}
              · {weather.conditionLabel} ({weather.source})
            </span>
          </div>

          <div style={{ maxWidth: 460 }}>
            <p
              style={{
                margin: "0 0 6px",
                color: accent,
                fontSize: 10,
                letterSpacing: ".26em",
                textTransform: "uppercase",
                fontWeight: 600,
              }}
            >
              Active Hero Scene
            </p>
            <h2
              style={{
                margin: "0 0 6px",
                font: "500 30px/1.05 Georgia, serif",
              }}
            >
              {activeAction?.name}
            </h2>
            <p
              style={{
                margin: 0,
                fontSize: 13,
                color: "rgba(247,243,236,.78)",
              }}
            >
              “{heroState.custom_caption.trim() || activeAction?.caption}”
            </p>
          </div>
        </div>
      </div>

      {/* 1-Click Character Action Switcher */}
      <div className="cms-panel">
        <div className="cms-panel-head">
          <div>
            <h2>Character Actions</h2>
            <p>
              Click any pose to switch your live hero immediately. Actions with
              a default timer auto-revert to your fallback pose.
            </p>
          </div>
          <button
            type="button"
            className="cms-btn cms-btn-gold"
            onClick={() => setEditingForm({ ...EMPTY_FORM })}
          >
            <Plus size={15} /> Add New Action
          </button>
        </div>

        <div className="cms-action-grid">
          {actions.map((action) => {
            const isLive = action.id === heroState.active_action_id;
            const cardAccent = action.accent_color || "#f0b744";
            return (
              <div
                key={action.id}
                className={`cms-action-card ${isLive ? "is-live" : ""}`}
                style={
                  isLive
                    ? {
                        borderColor: cardAccent,
                        boxShadow: `0 0 0 1px color-mix(in srgb, ${cardAccent} 45%, transparent), 0 14px 36px color-mix(in srgb, ${cardAccent} 22%, transparent)`,
                      }
                    : undefined
                }
              >
                <div
                  className="cms-action-thumb"
                  style={{
                    background: `radial-gradient(ellipse at 50% 85%, color-mix(in srgb, ${cardAccent} 18%, transparent), transparent 64%), linear-gradient(180deg, #121728 0%, #0b0e18 100%)`,
                  }}
                >
                  <img
                    src={action.image_url}
                    alt={action.name}
                    style={{
                      transform: `scale(${Math.min(
                        1.15,
                        Math.max(0.85, action.scale || 1)
                      )})`,
                    }}
                  />
                  {isLive && (
                    <span
                      className="cms-live-tag"
                      style={{ background: cardAccent }}
                    >
                      Live Now
                    </span>
                  )}
                  {action.default_duration_minutes && (
                    <span className="cms-timer-pill">
                      <Clock size={10} /> {action.default_duration_minutes}m
                    </span>
                  )}
                </div>

                <div className="cms-action-body">
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 6,
                    }}
                  >
                    <h3>{action.name}</h3>
                    <span
                      className="cms-accent-dot"
                      style={{ background: cardAccent }}
                      title={`Accent ${cardAccent}`}
                    />
                  </div>
                  <p>{action.caption}</p>

                  <div className="cms-action-btns">
                    <button
                      type="button"
                      className={`cms-btn cms-btn-sm ${
                        isLive ? "cms-btn-gold" : ""
                      }`}
                      style={
                        isLive
                          ? {
                              flex: 1,
                              background: cardAccent,
                              color: "#1a140c",
                              border: 0,
                            }
                          : { flex: 1 }
                      }
                      disabled={savingState || isLive}
                      onClick={() =>
                        patchHeroState({
                          active_action_id: action.id,
                          apply_default_duration: true,
                        })
                      }
                    >
                      {isLive ? (
                        <>
                          <Check size={13} /> Active
                        </>
                      ) : (
                        "Set Live"
                      )}
                    </button>
                    <button
                      type="button"
                      className="cms-btn cms-btn-sm"
                      aria-label={`Edit ${action.name}`}
                      onClick={() =>
                        setEditingForm({
                          id: action.id,
                          name: action.name,
                          slug: action.slug,
                          badge: action.badge,
                          caption: action.caption,
                          description: action.description,
                          image_url: action.image_url,
                          image_position:
                            action.image_position || "bottom center",
                          offset_x: action.offset_x || 0,
                          offset_y: action.offset_y || 0,
                          scale: action.scale || 1.0,
                          default_duration_minutes:
                            action.default_duration_minutes ?? null,
                          accent_color: action.accent_color || "#f0b744",
                        })
                      }
                    >
                      <Edit3 size={13} />
                    </button>
                    <button
                      type="button"
                      className="cms-btn cms-btn-sm cms-btn-danger"
                      aria-label={`Delete ${action.name}`}
                      onClick={() => handleDeleteAction(action.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Temporary Actions & Auto-Fallback Control */}
      <div className="cms-panel">
        <div className="cms-panel-head">
          <div>
            <h2>Temporary Actions & Auto-Fallback</h2>
            <p>
              Automatically revert short-lived activities back to your default
              action once the timer expires.
            </p>
          </div>
          {remainingLabel && (
            <span className="cms-status-tag status-new">
              <Clock size={11} style={{ marginRight: 5, verticalAlign: -1 }} />
              Reverts to {fallbackAction?.badge || "fallback"} ·{" "}
              {remainingLabel}
            </span>
          )}
        </div>

        <div className="cms-grid-2">
          <div className="cms-field">
            <label>Default Fallback Action</label>
            <select
              value={heroState.fallback_action_id ?? ""}
              onChange={(e) =>
                patchHeroState({
                  fallback_action_id: e.target.value
                    ? Number(e.target.value)
                    : null,
                })
              }
            >
              <option value="">None (stay until changed manually)</option>
              {actions.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.badge})
                </option>
              ))}
            </select>
          </div>

          <div className="cms-field">
            <label>Current Live Action Timer</label>
            <div className="cms-pill-row">
              {QUICK_TIMERS.map((t) => {
                const isPermanentActive =
                  t.value === null && !heroState.action_expires_at;
                return (
                  <button
                    key={String(t.value)}
                    type="button"
                    className={`cms-chip ${
                      isPermanentActive ? "is-active" : ""
                    }`}
                    disabled={savingState}
                    onClick={() =>
                      patchHeroState({ duration_minutes: t.value })
                    }
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Real-Life Automation & Remote Triggers */}
      <div className="cms-panel">
        <div className="cms-panel-head">
          <div>
            <h2 style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <Webhook size={19} style={{ color: "#e9b85e" }} /> Real-Life
              Triggers & 1-Tap Remote API
            </h2>
            <p>
              Trigger live character changes from an iOS Shortcut, Apple Watch,
              Telegram bot, Strava/Zapier, or GitHub push webhooks.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="cms-btn cms-btn-sm"
              onClick={() => setShowToken((v) => !v)}
            >
              {showToken ? <EyeOff size={13} /> : <Eye size={13} />}
              {showToken ? "Hide Token" : "Reveal Token"}
            </button>
            <button
              type="button"
              className="cms-btn cms-btn-sm"
              onClick={handleRotateToken}
            >
              <KeyRound size={13} /> Rotate Secret
            </button>
          </div>
        </div>

        <div className="cms-grid-2">
          <div className="cms-field">
            <label>Secret Webhook Token</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input value={tokenForDisplay} readOnly />
              <button
                type="button"
                className="cms-btn cms-btn-sm"
                onClick={() =>
                  copyText(heroState.webhook_token, "Webhook token")
                }
              >
                <Copy size={13} /> Copy
              </button>
            </div>
          </div>

          <div className="cms-field">
            <label>Target Action for Quick Link / Snippet</label>
            <select
              value={shortcutSlug}
              onChange={(e) => setShortcutSlug(e.target.value)}
            >
              {actions.map((a) => (
                <option key={a.id} value={a.slug}>
                  {a.name} (slug: {a.slug})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="cms-trigger-grid">
          <div className="cms-trigger-card">
            <div className="cms-trigger-head">
              <strong>iOS Shortcut / 1-Tap GET URL</strong>
              <button
                type="button"
                className="cms-btn cms-btn-sm"
                onClick={() => copyText(shortcutUrl, "1-tap shortcut URL")}
              >
                <Copy size={12} /> Copy URL
              </button>
            </div>
            <p>
              Add a “Get Contents of URL” action in Apple Shortcuts to flip your
              hero from your phone home screen.
            </p>
            <code className="cms-code-line">
              {showToken
                ? shortcutUrl
                : `${origin}/api/action/live?token=••••••&action=${shortcutSlug}`}
            </code>
          </div>

          <div className="cms-trigger-card">
            <div className="cms-trigger-head">
              <strong>GitHub Push Auto-Trigger</strong>
              <button
                type="button"
                className="cms-btn cms-btn-sm"
                onClick={() =>
                  copyText(githubWebhookUrl, "GitHub webhook URL")
                }
              >
                <Copy size={12} /> Copy Webhook
              </button>
            </div>
            <p>
              Add as a GitHub repo Webhook (Content-Type: JSON, push events).
              Pushing commits switches you to <em>Deep in Code</em> for 60m.
            </p>
            <code className="cms-code-line">
              {showToken
                ? githubWebhookUrl
                : `${origin}/api/action/live?token=••••••`}
            </code>
          </div>

          <div className="cms-trigger-card" style={{ gridColumn: "1 / -1" }}>
            <div className="cms-trigger-head">
              <strong>Mobile Companion App API (`/api/mobile/*`)</strong>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <Link
                  href="/remote"
                  target="_blank"
                  className="cms-btn cms-btn-sm cms-btn-gold"
                >
                  <Smartphone size={12} /> Open Mobile Remote
                </Link>
                <button
                  type="button"
                  className="cms-btn cms-btn-sm"
                  onClick={() => copyText(`${origin}/api/mobile`, "Mobile API base URL")}
                >
                  <Copy size={12} /> Copy Base URL
                </button>
              </div>
            </div>
            <p>
              Full CORS-enabled Bearer-token API for React Native, Expo, Flutter,
              or Swift apps — fetch added actions, 1-tap switch live status, read
              &amp; manage enquiries, and receive real-time SSE push events.
            </p>
            <pre className="cms-code-block">
              {`GET  ${origin}/api/mobile/bootstrap          # Actions + live state + weather + unread enquiries
GET  ${origin}/api/mobile/actions            # Fetch all actions (with absolute PNG URLs)
POST ${origin}/api/mobile/actions/activate   # 1-tap switch: {"slug":"${shortcutSlug}"}
GET  ${origin}/api/mobile/enquiries          # Fetch inbox (?status=new&sinceId=0)
PATCH ${origin}/api/mobile/enquiries/:id     # Mark read / replied / archived
GET  ${origin}/api/mobile/stream             # Real-time SSE events (enquiry.created, hero.updated)`}
            </pre>

            <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,.08)" }}>
              <label
                style={{
                  display: "block",
                  fontSize: 10,
                  letterSpacing: ".15em",
                  textTransform: "uppercase",
                  color: "rgba(247,243,236,.62)",
                  marginBottom: 7,
                }}
              >
                New Enquiry Push Webhook URL (Optional — works with ntfy.sh, Expo Push, Telegram, Zapier)
              </label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input
                  style={{ flex: 1, minWidth: 240 }}
                  value={enquiryWebhookUrl}
                  onChange={(e) => setEnquiryWebhookUrl(e.target.value)}
                  placeholder="https://ntfy.sh/ahmed-studio-enquiries  or your push server URL"
                />
                <button
                  type="button"
                  className="cms-btn cms-btn-sm cms-btn-gold"
                  disabled={savingState}
                  onClick={() =>
                    patchHeroState({ enquiry_webhook_url: enquiryWebhookUrl })
                  }
                >
                  Save Hook
                </button>
                <button
                  type="button"
                  className="cms-btn cms-btn-sm"
                  disabled={testingPush}
                  onClick={handleTestPush}
                >
                  <Send size={12} /> {testingPush ? "Sending..." : "Test Push"}
                </button>
              </div>
            </div>
          </div>

          <div className="cms-trigger-card" style={{ gridColumn: "1 / -1" }}>
            <div className="cms-trigger-head">
              <strong>REST API / Telegram / Zapier (POST JSON)</strong>
              <button
                type="button"
                className="cms-btn cms-btn-sm"
                onClick={() => copyText(curlSnippet, "cURL command")}
              >
                <Copy size={12} /> Copy cURL
              </button>
            </div>
            <pre className="cms-code-block">
              {showToken
                ? curlSnippet
                : `curl -X POST "${origin}/api/action/live" \\\n  -H "Authorization: Bearer ••••••" \\\n  -H "Content-Type: application/json" \\\n  -d '{"action":"${shortcutSlug}","durationMinutes":45}'`}
            </pre>
          </div>
        </div>
      </div>

      {/* Atmosphere, Exact Location Weather & Status Panel */}
      <div className="cms-panel">
        <div className="cms-panel-head">
          <div>
            <h2>Exact Location Weather, Day/Night & Live Status</h2>
            <p>
              Pulls real-time hyper-local weather, temperature, humidity, wind,
              and sunrise/sunset for your exact coordinates.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="cms-btn cms-btn-sm"
              disabled={locatingGps}
              onClick={handleUseMyGps}
            >
              <Crosshair size={13} />{" "}
              {locatingGps ? "Detecting GPS..." : "Use My Exact GPS"}
            </button>
            <button
              type="button"
              className="cms-btn cms-btn-sm"
              onClick={() =>
                patchHeroState({ weather_mode: heroState.weather_mode })
              }
            >
              <RefreshCw size={13} /> Refresh Weather
            </button>
          </div>
        </div>

        {/* Exact Local Weather Telemetry Strip */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            alignItems: "center",
            padding: "12px 14px",
            borderRadius: 12,
            border: "1px solid rgba(255,224,174,.14)",
            background: "rgba(8,10,16,.55)",
            marginBottom: 18,
            fontSize: 12,
            color: "rgba(247,243,236,.8)",
          }}
        >
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              color: "#ffda8a",
              fontWeight: 600,
            }}
          >
            <MapPin size={13} /> {weather.location}
          </span>
          <span style={{ opacity: 0.4 }}>·</span>
          <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 11 }}>
            {Math.abs(weather.latitude).toFixed(4)}°
            {weather.latitude >= 0 ? "N" : "S"},{" "}
            {Math.abs(weather.longitude).toFixed(4)}°
            {weather.longitude >= 0 ? "E" : "W"}
          </span>
          <span style={{ opacity: 0.4 }}>·</span>
          <span>
            {weather.temperatureC}°C (feels {weather.feelsLikeC}°C) ·{" "}
            {weather.conditionLabel}
          </span>
          <span style={{ opacity: 0.4 }}>·</span>
          <span>
            Humidity {weather.humidity}% · Wind {weather.windKmh} km/h
          </span>
          <span style={{ opacity: 0.4 }}>·</span>
          <span>
            Sunrise {weather.sunrise} / Sunset {weather.sunset} ({weather.source})
          </span>
        </div>

        <div className="cms-grid-2">
          <div className="cms-field">
            <label>Atmosphere Source Mode</label>
            <div className="cms-pill-row">
              {(["auto", "manual"] as WeatherMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`cms-chip ${
                    heroState.weather_mode === mode ? "is-active" : ""
                  }`}
                  onClick={() => patchHeroState({ weather_mode: mode })}
                >
                  {mode === "auto"
                    ? "Auto (Exact Location Live Weather)"
                    : "Manual Override"}
                </button>
              ))}
            </div>
          </div>

          <div className="cms-field">
            <label>Visitor Scene Preview Widget</label>
            <div className="cms-pill-row">
              <button
                type="button"
                className={`cms-chip ${
                  heroState.allow_visitor_preview ? "is-active" : ""
                }`}
                onClick={() => patchHeroState({ allow_visitor_preview: 1 })}
              >
                Enabled (Visitors can test scenes)
              </button>
              <button
                type="button"
                className={`cms-chip ${
                  !heroState.allow_visitor_preview ? "is-active" : ""
                }`}
                onClick={() => patchHeroState({ allow_visitor_preview: 0 })}
              >
                Hidden
              </button>
            </div>
          </div>
        </div>

        {heroState.weather_mode === "manual" && (
          <div className="cms-grid-2" style={{ marginTop: 8 }}>
            <div className="cms-field">
              <label>Manual Time of Day</label>
              <div className="cms-pill-row">
                {TIMES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    className={`cms-chip ${
                      heroState.manual_time_of_day === t.value
                        ? "is-active"
                        : ""
                    }`}
                    onClick={() =>
                      patchHeroState({ manual_time_of_day: t.value })
                    }
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="cms-field">
              <label>Manual Weather Condition</label>
              <div className="cms-pill-row">
                {WEATHERS.map((w) => (
                  <button
                    key={w.value}
                    type="button"
                    className={`cms-chip ${
                      heroState.manual_weather === w.value ? "is-active" : ""
                    }`}
                    onClick={() => patchHeroState({ manual_weather: w.value })}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="cms-grid-2" style={{ marginTop: 8 }}>
          <div className="cms-field">
            <label>Exact Location Name (Island / City)</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="Nellaidhoo, Maldives"
              />
              <button
                type="button"
                className="cms-btn cms-btn-sm"
                disabled={geocoding}
                onClick={handleLookupLocation}
              >
                <Search size={13} /> {geocoding ? "Finding..." : "Lookup"}
              </button>
            </div>
          </div>

          <div className="cms-field">
            <label>Exact Coordinates (Latitude / Longitude)</label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <input
                type="number"
                step="0.0001"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder="6.7151"
                aria-label="Latitude"
              />
              <input
                type="number"
                step="0.0001"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="72.9468"
                aria-label="Longitude"
              />
            </div>
          </div>
        </div>

        <div className="cms-field">
          <label>Custom Status Caption Override (Optional)</label>
          <input
            value={customCaption}
            onChange={(e) => setCustomCaption(e.target.value)}
            placeholder="Leave blank to use the active character's default caption"
          />
        </div>

        <button
          type="button"
          className="cms-btn cms-btn-gold"
          disabled={savingState}
          onClick={() =>
            patchHeroState({
              custom_caption: customCaption,
              location_name: locationName,
              latitude: Number(latitude),
              longitude: Number(longitude),
            })
          }
        >
          Save Exact Location & Status
        </button>
      </div>

      {/* Upgraded Interactive Edit / Create Action Modal */}
      {editingForm && (
        <ActionEditorModal
          initialForm={editingForm}
          backdropSrc={backdropSrc}
          locationLabel={weather.location}
          onClose={() => setEditingForm(null)}
          onSave={handleSaveAction}
          onImageLinked={(updated) =>
            onActionsChange(
              actions.map((a) => (a.id === updated.id ? updated : a))
            )
          }
          notify={notify}
        />
      )}
    </div>
  );
}
