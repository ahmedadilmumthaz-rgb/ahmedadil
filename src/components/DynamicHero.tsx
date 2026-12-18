"use client";

import { useEffect, useState } from "react";
import {
  Cloud,
  CloudLightning,
  CloudRain,
  Moon,
  SlidersHorizontal,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react";
import HeroAtmosphere from "./HeroAtmosphere";
import SocialIconSvg from "./SocialIconSvg";
import { BACKDROP_ASSETS, resolveBackdropId } from "@/lib/backdrops";
import { fetchClientLiveWeather } from "@/lib/weather-client";
import type {
  HeroAction,
  HeroState,
  SiteSettings,
  TimeOfDay,
  WeatherCondition,
  WeatherSnapshot,
} from "@/lib/types";

interface Props {
  settings: SiteSettings;
  heroState: HeroState;
  actions: HeroAction[];
  activeAction: HeroAction;
  weather: WeatherSnapshot;
}

const TIME_OPTIONS: { value: TimeOfDay; label: string }[] = [
  { value: "dawn", label: "Dawn" },
  { value: "day", label: "Day" },
  { value: "sunset", label: "Sunset" },
  { value: "night", label: "Night" },
];

const WEATHER_OPTIONS: { value: WeatherCondition; label: string }[] = [
  { value: "clear", label: "Clear" },
  { value: "cloudy", label: "Cloudy" },
  { value: "rain", label: "Rain" },
  { value: "storm", label: "Storm" },
];

function WeatherIcon({
  timeOfDay,
  condition,
}: {
  timeOfDay: TimeOfDay;
  condition: WeatherCondition;
}) {
  if (condition === "storm") return <CloudLightning size={13} />;
  if (condition === "rain") return <CloudRain size={13} />;
  if (condition === "cloudy") return <Cloud size={13} />;
  if (timeOfDay === "night") return <Moon size={13} />;
  if (timeOfDay === "dawn") return <Sunrise size={13} />;
  if (timeOfDay === "sunset") return <Sunset size={13} />;
  return <Sun size={13} />;
}

export default function DynamicHero({
  settings,
  heroState,
  actions,
  activeAction,
  weather,
}: Props) {
  const [liveWeather, setLiveWeather] = useState<WeatherSnapshot>(weather);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewActionId, setPreviewActionId] = useState<number | null>(null);
  const [previewTime, setPreviewTime] = useState<TimeOfDay | null>(null);
  const [previewWeather, setPreviewWeather] =
    useState<WeatherCondition | null>(null);

  // Sync exact hyper-local live weather directly in the browser when in Auto mode
  useEffect(() => {
    setLiveWeather(weather);
    if (heroState.weather_mode !== "auto") return;
    let cancelled = false;
    const syncWeather = async () => {
      const fresh = await fetchClientLiveWeather(
        heroState.latitude,
        heroState.longitude,
        heroState.location_name
      );
      if (!cancelled && fresh) {
        setLiveWeather(fresh);
      }
    };
    if (weather.source === "fallback") {
      syncWeather();
    }
    const timer = setInterval(syncWeather, 1000 * 60 * 10);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [
    heroState.latitude,
    heroState.longitude,
    heroState.location_name,
    heroState.weather_mode,
    weather,
  ]);

  const displayedAction =
    actions.find((a) => a.id === previewActionId) ?? activeAction;
  const displayedTime = previewTime ?? liveWeather.timeOfDay;
  const displayedWeather = previewWeather ?? liveWeather.condition;
  const isPreviewing =
    previewActionId !== null ||
    previewTime !== null ||
    previewWeather !== null;

  const shortLocation = liveWeather.location.split(",")[0]?.trim() || liveWeather.location;

  const activeBackdropId = resolveBackdropId(displayedTime, displayedWeather);
  const activeAccent = displayedAction?.accent_color || "#f0b744";

  const liveCaption =
    !previewActionId && heroState.custom_caption.trim()
      ? heroState.custom_caption.trim()
      : displayedAction?.caption || "Ideas into experiences";

  const showClouds =
    displayedWeather === "cloudy" ||
    displayedWeather === "rain" ||
    displayedWeather === "storm";

  const resetPreview = () => {
    setPreviewActionId(null);
    setPreviewTime(null);
    setPreviewWeather(null);
  };

  return (
    <section
      className="hero"
      id="home"
      aria-label={`${settings.brand_name} introduction`}
      data-time={displayedTime}
      data-weather={displayedWeather}
      style={{ "--action-accent": activeAccent } as React.CSSProperties}
    >
      {/* LAYER 1: Independent Dynamic Weather + Day/Night Maldives Backdrop */}
      <div className="hero-bg-stack" aria-hidden="true">
        {BACKDROP_ASSETS.map((backdrop) => {
          const isCurrent = backdrop.id === activeBackdropId;
          return (
            <div
              key={backdrop.id}
              className={`hero-backdrop-layer ${isCurrent ? "is-current" : ""}`}
            >
              <img
                src={backdrop.src}
                alt={backdrop.label}
                loading={isCurrent ? "eager" : "lazy"}
              />
            </div>
          );
        })}
      </div>

      {/* Subtle atmospheric weather glaze & drifting clouds */}
      <div className="hero-atmosphere-tint" aria-hidden="true" />
      <div
        className={`hero-clouds ${showClouds ? "is-visible" : ""}`}
        aria-hidden="true"
      >
        <div className="hero-cloud c1" />
        <div className="hero-cloud c2" />
        <div className="hero-cloud c3" />
      </div>

      {/* Signature left-to-right editorial navy readability veil */}
      <div className="hero-scrim" aria-hidden="true" />

      {/* LAYER 2: Independent Transparent Character Action Cutout */}
      <div className="hero-character-stage" aria-hidden="true">
        <div className="hero-character-glow" />
        {actions.map((action) => {
          const isCurrent = action.id === displayedAction?.id;
          const pos = action.image_position || "bottom center";
          const justify = pos.includes("left")
            ? "flex-start"
            : pos.includes("right")
              ? "flex-end"
              : "center";
          const align = pos.includes("top")
            ? "flex-start"
            : pos.includes("bottom")
              ? "flex-end"
              : "center";
          return (
            <div
              key={action.id}
              className={`hero-character-layer ${isCurrent ? "is-current" : ""}`}
              style={{ justifyContent: justify, alignItems: align }}
            >
              <img
                src={action.image_url}
                alt={action.name}
                style={{
                  objectPosition: pos,
                  transform: `translate(${action.offset_x || 0}px, ${
                    action.offset_y || 0
                  }px) scale(${action.scale || 1})`,
                  transformOrigin: pos,
                }}
                loading={isCurrent ? "eager" : "lazy"}
              />
            </div>
          );
        })}
      </div>

      {/* LAYER 3: Foreground live stars, rainfall & storm lightning */}
      <HeroAtmosphere
        timeOfDay={displayedTime}
        weather={displayedWeather}
      />

      {/* Top Navigation */}
      <header className="topbar">
        <a
          className="brand"
          href="#home"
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
        </a>
        <nav className="nav" aria-label="Main navigation">
          <a href="#work">Selected work</a>
          <a href="#about">About</a>
          <a href="#gallery">Gallery</a>
          <a className="nav-cta" href="#contact">
            Let&apos;s talk ↗
          </a>
        </nav>
      </header>

      {/* Live Status & Weather Pill */}
      <div
        className="hero-live-pill"
        role="status"
        aria-live="polite"
        style={{
          borderColor: `color-mix(in srgb, ${activeAccent} 46%, rgba(255,255,255,.16))`,
          boxShadow: `0 12px 32px rgba(0,0,0,.32), 0 0 22px color-mix(in srgb, ${activeAccent} 16%, transparent)`,
        }}
      >
        <span
          className="hero-live-dot"
          style={{
            background: activeAccent,
            boxShadow: `0 0 12px ${activeAccent}`,
          }}
        />
        <span className="hero-live-caption" style={{ color: activeAccent }}>
          {displayedAction?.badge || "Active"}
        </span>
        <span className="hero-live-sep">·</span>
        <span>{liveCaption}</span>
        <span className="hero-live-sep">·</span>
        <WeatherIcon
          timeOfDay={displayedTime}
          condition={displayedWeather}
        />
        <span>
          {shortLocation} · {liveWeather.temperatureC}°C{" "}
          {previewWeather ? displayedWeather : liveWeather.conditionLabel} ·{" "}
          {liveWeather.localTime}
        </span>
      </div>

      {/* Left-aligned Hero Typography (hero.html) */}
      <div className="hero-shell">
        <main className="hero-content">
          <p className="hero-eyebrow">{settings.hero_eyebrow}</p>
          <h1>
            {settings.hero_first_name}
            <br />
            <span>{settings.hero_last_name}</span>
          </h1>
          <p className="roles">
            {settings.hero_roles.map((role, idx) => (
              <span
                key={`${role}-${idx}`}
                style={{ display: "inline-flex", alignItems: "center", gap: 12 }}
              >
                {idx > 0 && <i>·</i>}
                <span>{role}</span>
              </span>
            ))}
          </p>
          <div className="accent-line" />
          <p className="hero-intro">{settings.hero_intro}</p>

          <div className="actions">
            <a className="button button-primary" href="#work">
              {settings.hero_primary_cta} <span className="arrow">→</span>
            </a>
            <a className="button button-secondary" href="#about">
              <span className="arrow">↗</span> {settings.hero_secondary_cta}
            </a>
          </div>

          <nav className="socials" aria-label="Social profiles">
            {(settings.social_links || [])
              .filter(
                (item) =>
                  item.enabled &&
                  item.url.trim() &&
                  (item.placement === "both" || item.placement === "hero")
              )
              .map((item) => {
                const isMail = item.url.trim().startsWith("mailto:");
                return (
                  <a
                    key={item.id}
                    className="social"
                    href={item.url.trim()}
                    target={isMail ? undefined : "_blank"}
                    rel={isMail ? undefined : "noopener noreferrer"}
                    aria-label={item.label}
                    title={item.label}
                  >
                    <SocialIconSvg icon={item.icon} />
                  </a>
                );
              })}
          </nav>
        </main>
      </div>

      {/* Visitor Interactive Preview Popover */}
      {Boolean(heroState.allow_visitor_preview) && previewOpen && (
        <div
          className="hero-preview-panel"
          role="dialog"
          aria-label="Preview dynamic hero atmosphere and actions"
        >
          <div className="preview-panel-head">
            <strong>
              {isPreviewing
                ? "Previewing Scene"
                : `Live · ${liveWeather.location}`}
            </strong>
            {isPreviewing && (
              <button
                type="button"
                className="preview-reset-btn"
                onClick={resetPreview}
              >
                Reset to Live
              </button>
            )}
          </div>

          <div className="preview-group">
            <span className="preview-group-label">Character Action</span>
            <div className="preview-chips">
              {actions.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  className={`preview-chip ${
                    displayedAction?.id === action.id ? "is-selected" : ""
                  }`}
                  onClick={() => setPreviewActionId(action.id)}
                >
                  {action.badge}
                </button>
              ))}
            </div>
          </div>

          <div className="preview-group">
            <span className="preview-group-label">Time of Day</span>
            <div className="preview-chips">
              {TIME_OPTIONS.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  className={`preview-chip ${
                    displayedTime === t.value ? "is-selected" : ""
                  }`}
                  onClick={() => setPreviewTime(t.value)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="preview-group">
            <span className="preview-group-label">Weather</span>
            <div className="preview-chips">
              {WEATHER_OPTIONS.map((w) => (
                <button
                  key={w.value}
                  type="button"
                  className={`preview-chip ${
                    displayedWeather === w.value ? "is-selected" : ""
                  }`}
                  onClick={() => setPreviewWeather(w.value)}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Right Controls */}
      <div className="hero-bottom-bar">
        {Boolean(heroState.allow_visitor_preview) && (
          <button
            type="button"
            className="hero-preview-trigger"
            aria-expanded={previewOpen}
            onClick={() => setPreviewOpen((v) => !v)}
          >
            <SlidersHorizontal size={12} />
            <span>{isPreviewing ? "Preview Active" : "Scene Preview"}</span>
          </button>
        )}
        <a className="hero-note" href="#work">
          <span className="scroll-icon" aria-hidden="true" />
          <span>Scroll down</span>
        </a>
      </div>
    </section>
  );
}
