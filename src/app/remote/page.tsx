"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Clock,
  Cloud,
  CloudLightning,
  CloudRain,
  Inbox,
  KeyRound,
  Mail,
  Radio,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";
import type {
  Enquiry,
  ManualTimeOfDay,
  WeatherCondition,
  WeatherMode,
  WeatherSnapshot,
} from "@/lib/types";
import "./remote.css";

interface MobileAction {
  id: number;
  slug: string;
  name: string;
  badge: string;
  caption: string;
  imageUrl: string;
  accentColor: string;
  defaultDurationMinutes: number | null;
  isLive: boolean;
}

interface BootstrapPayload {
  hero: {
    activeActionId: number;
    actionExpiresAt: string | null;
    customCaption: string;
    effectiveCaption: string;
    weatherMode: WeatherMode;
    manualWeather: WeatherCondition;
    manualTimeOfDay: ManualTimeOfDay;
    weatherExpiresAt: string | null;
    locationName: string;
    backdropUrl: string;
    brandLogoUrl?: string | null;
    activeAction: MobileAction | null;
  };
  weather: WeatherSnapshot;
  actions: MobileAction[];
  enquiriesSummary: {
    total: number;
    unreadCount: number;
    recent: Enquiry[];
  };
}

const STORAGE_KEY = "ahmed_mobile_api_token";

const DURATION_MODES: {
  value: "default" | "permanent" | "30" | "60" | "120";
  label: string;
}[] = [
  { value: "default", label: "Auto Timer" },
  { value: "permanent", label: "Permanent" },
  { value: "30", label: "30m" },
  { value: "60", label: "1h" },
  { value: "120", label: "2h" },
];

const WEATHER_BUTTONS: {
  value: "auto" | WeatherCondition;
  label: string;
}[] = [
  { value: "auto", label: "Auto" },
  { value: "clear", label: "Clear" },
  { value: "cloudy", label: "Cloudy" },
  { value: "rain", label: "Rain" },
  { value: "storm", label: "Storm" },
];

const TIME_BUTTONS: { value: ManualTimeOfDay; label: string }[] = [
  { value: "auto", label: "Auto Clock" },
  { value: "dawn", label: "Dawn" },
  { value: "day", label: "Day" },
  { value: "sunset", label: "Sunset" },
  { value: "night", label: "Night" },
];

const WEATHER_TIMERS: { value: number | null; label: string }[] = [
  { value: 60, label: "1h" },
  { value: 120, label: "2h" },
  { value: 240, label: "4h" },
  { value: null, label: "Hold" },
];

function formatRemainingShort(iso: string | null, nowMs: number): string | null {
  if (!iso) return null;
  const diff = Date.parse(iso) - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return "Reverting…";
  const mins = Math.ceil(diff / 60_000);
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${mins}m`;
}

function WeatherGlyph({ kind }: { kind: "auto" | WeatherCondition }) {
  if (kind === "auto") return <Radio size={14} />;
  if (kind === "clear") return <Sun size={14} />;
  if (kind === "cloudy") return <Cloud size={14} />;
  if (kind === "rain") return <CloudRain size={14} />;
  return <CloudLightning size={14} />;
}

export default function MobileRemotePage() {
  const [token, setToken] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [authRequired, setAuthRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"actions" | "enquiries">("actions");
  const [durationMode, setDurationMode] = useState<
    "default" | "permanent" | "30" | "60" | "120"
  >("default");
  const [weatherDuration, setWeatherDuration] = useState<number | null>(120);
  const [weatherOptionsOpen, setWeatherOptionsOpen] = useState(false);
  const [updatingWeather, setUpdatingWeather] = useState(false);
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activatingId, setActivatingId] = useState<number | null>(null);
  const [sseConnected, setSseConnected] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [toast, setToast] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? "" : prev)), 2600);
  };

  const buildHeaders = useCallback(
    (tok: string): HeadersInit => {
      const h: Record<string, string> = { "Content-Type": "application/json" };
      if (tok) h.Authorization = `Bearer ${tok}`;
      return h;
    },
    []
  );

  const loadAll = useCallback(
    async (tok: string) => {
      setLoading(true);
      try {
        const headers = buildHeaders(tok);
        const [bootRes, enqRes] = await Promise.all([
          fetch("/api/mobile/bootstrap", { headers, cache: "no-store" }),
          fetch("/api/mobile/enquiries?limit=50", { headers, cache: "no-store" }),
        ]);

        if (bootRes.status === 401) {
          setAuthRequired(true);
          setData(null);
          return;
        }

        if (bootRes.ok) {
          const boot = (await bootRes.json()) as BootstrapPayload;
          setData(boot);
          setAuthRequired(false);
          setNowMs(Date.now());
        }
        if (enqRes.ok) {
          const enqJson = (await enqRes.json()) as {
            enquiries: Enquiry[];
            unreadCount: number;
          };
          setEnquiries(enqJson.enquiries);
          setUnreadCount(enqJson.unreadCount);
        }
      } finally {
        setLoading(false);
      }
    },
    [buildHeaders]
  );

  // Initial load (supports saved token OR existing Studio CMS session cookie)
  useEffect(() => {
    const saved =
      typeof window !== "undefined"
        ? window.localStorage.getItem(STORAGE_KEY) || ""
        : "";
    setToken(saved);
    setTokenInput(saved);
    loadAll(saved);
  }, [loadAll]);

  // Keep countdown timers fresh every 30s when an expiry is active
  useEffect(() => {
    if (!data?.hero.weatherExpiresAt && !data?.hero.actionExpiresAt) return;
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [data?.hero.weatherExpiresAt, data?.hero.actionExpiresAt]);

  // Real-time SSE connection for instant new enquiries & hero/weather sync
  useEffect(() => {
    if (authRequired || !data) return;
    const streamUrl = token
      ? `/api/mobile/stream?token=${encodeURIComponent(token)}`
      : "/api/mobile/stream";

    const es = new EventSource(streamUrl);
    es.addEventListener("connected", () => setSseConnected(true));
    es.addEventListener("enquiry.created", (e) => {
      try {
        const parsed = JSON.parse((e as MessageEvent).data) as {
          payload: Enquiry;
        };
        if (parsed.payload?.id) {
          setEnquiries((prev) =>
            prev.some((x) => x.id === parsed.payload.id)
              ? prev
              : [parsed.payload, ...prev]
          );
          setUnreadCount((c) => c + 1);
          showToast(`New enquiry from ${parsed.payload.name}`);
        }
      } catch {
        // Ignore parse error
      }
    });
    es.addEventListener("hero.updated", () => {
      loadAll(token);
    });
    es.onerror = () => setSseConnected(false);

    return () => {
      es.close();
      setSseConnected(false);
    };
  }, [authRequired, data !== null, token, loadAll]);

  const handleSaveToken = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tokenInput.trim();
    if (!cleaned) return;
    window.localStorage.setItem(STORAGE_KEY, cleaned);
    setToken(cleaned);
    loadAll(cleaned);
  };

  const handleTapAction = async (action: MobileAction) => {
    setActivatingId(action.id);
    try {
      const payload: Record<string, unknown> = { actionId: action.id };
      if (durationMode === "permanent") {
        payload.durationMinutes = null;
      } else if (durationMode !== "default") {
        payload.durationMinutes = Number(durationMode);
      } else {
        payload.useDefaultDuration = true;
      }

      const res = await fetch("/api/mobile/actions/activate", {
        method: "POST",
        headers: buildHeaders(token),
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        await loadAll(token);
        showToast(`Live: ${action.badge}`);
      } else {
        showToast("Could not switch action");
      }
    } finally {
      setActivatingId(null);
    }
  };

  const handleWeatherOverride = async (
    patch: {
      mode?: WeatherMode;
      condition?: WeatherCondition | "auto";
      timeOfDay?: ManualTimeOfDay;
      durationMinutes?: number | null;
    },
    successLabel: string
  ) => {
    setUpdatingWeather(true);
    try {
      const res = await fetch("/api/mobile/weather", {
        method: "POST",
        headers: buildHeaders(token),
        body: JSON.stringify(patch),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        hero?: {
          weatherMode: WeatherMode;
          manualWeather: WeatherCondition;
          manualTimeOfDay: ManualTimeOfDay;
          weatherExpiresAt: string | null;
          backdropUrl: string;
        };
        weather?: WeatherSnapshot;
        error?: string;
      };
      if (res.ok && json.hero && json.weather) {
        setData((prev) =>
          prev
            ? {
                ...prev,
                hero: {
                  ...prev.hero,
                  weatherMode: json.hero!.weatherMode,
                  manualWeather: json.hero!.manualWeather,
                  manualTimeOfDay: json.hero!.manualTimeOfDay,
                  weatherExpiresAt: json.hero!.weatherExpiresAt,
                  backdropUrl: json.hero!.backdropUrl,
                },
                weather: json.weather!,
              }
            : prev
        );
        setNowMs(Date.now());
        showToast(successLabel);
      } else {
        showToast(json.error || "Could not update weather");
      }
    } finally {
      setUpdatingWeather(false);
    }
  };

  const handleEnquiryStatus = async (
    id: number,
    status: Enquiry["status"]
  ) => {
    const res = await fetch(`/api/mobile/enquiries/${id}`, {
      method: "PATCH",
      headers: buildHeaders(token),
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      const next = enquiries.map((e) => (e.id === id ? { ...e, status } : e));
      setEnquiries(next);
      setUnreadCount(next.filter((e) => e.status === "new").length);
      showToast(`Marked ${status}`);
    }
  };

  const handleDeleteEnquiry = async (id: number) => {
    if (!confirm("Delete this enquiry?")) return;
    const res = await fetch(`/api/mobile/enquiries/${id}`, {
      method: "DELETE",
      headers: buildHeaders(token),
    });
    if (res.ok) {
      const next = enquiries.filter((e) => e.id !== id);
      setEnquiries(next);
      setUnreadCount(next.filter((e) => e.status === "new").length);
      showToast("Enquiry removed");
    }
  };

  const active = data?.hero.activeAction;
  const accent = active?.accentColor || "#f0b744";
  const isManualWeather = data?.hero.weatherMode === "manual";
  const weatherRemaining = formatRemainingShort(
    data?.hero.weatherExpiresAt ?? null,
    nowMs
  );

  return (
    <div
      className="remote-shell"
      style={{ "--action-accent": accent } as React.CSSProperties}
    >
      <div className="remote-container">
        <header className="remote-top">
          <div className="remote-brand">
            <span className="remote-mark">
              {data?.hero.brandLogoUrl ? (
                <img
                  src={data.hero.brandLogoUrl}
                  alt="Brand logo"
                  className="remote-mark-img"
                />
              ) : (
                "A"
              )}
            </span>
            <div>
              <strong>Live Remote</strong>
              <small>Ahmed Adil · Companion</small>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              className={`remote-live-pill ${sseConnected ? "" : "is-offline"}`}
            >
              <span className="remote-live-dot" />
              {sseConnected ? "Live" : "Sync"}
            </span>
            {!authRequired && (
              <button
                type="button"
                className="remote-btn"
                style={{ padding: "7px 9px" }}
                aria-label="Refresh"
                onClick={() => loadAll(token)}
              >
                <RefreshCw size={13} />
              </button>
            )}
          </div>
        </header>

        {authRequired ? (
          <div className="remote-auth-card">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginBottom: 8,
              }}
            >
              <KeyRound size={18} style={{ color: "#ffda8a" }} />
              <h2 style={{ margin: 0, font: "500 20px/1.2 Georgia, serif" }}>
                Connect Your Mobile Remote
              </h2>
            </div>
            <p
              style={{
                fontSize: 13,
                color: "rgba(247,243,236,.65)",
                lineHeight: 1.6,
                margin: "0 0 16px",
              }}
            >
              Paste your Secret Webhook Token from Studio CMS → Dynamic Hero →
              Real-Life Triggers (or sign in to /admin on this device).
            </p>
            <form onSubmit={handleSaveToken}>
              <input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Paste secret API token"
                required
              />
              <button
                type="submit"
                className="remote-btn remote-btn-gold"
                style={{ width: "100%", justifyContent: "center", padding: 12 }}
              >
                Connect Remote
              </button>
            </form>
          </div>
        ) : loading && !data ? (
          <p
            style={{
              color: "rgba(247,243,236,.6)",
              textAlign: "center",
              marginTop: 60,
            }}
          >
            Loading your live studio…
          </p>
        ) : data ? (
          <>
            {/* Live Hero Status Card */}
            <div className="remote-stage">
              <img
                src={data.hero.backdropUrl}
                alt="Live backdrop"
                className="remote-stage-bg"
              />
              <div className="remote-stage-scrim" />
              {active && (
                <img
                  src={active.imageUrl}
                  alt={active.name}
                  className="remote-stage-char"
                />
              )}
              <div className="remote-stage-copy">
                <span className="remote-stage-eyebrow">
                  LIVE NOW · {active?.badge}
                </span>
                <div>
                  <h1>{active?.name}</h1>
                  <p>“{data.hero.effectiveCaption}”</p>
                </div>
                <span className="remote-stage-meta">
                  {data.weather.location} · {data.weather.temperatureC}°C{" "}
                  {data.weather.conditionLabel} · {data.weather.timeLabel}
                  {isManualWeather ? " (Override)" : ""}
                </span>
              </div>
            </div>

            {tab === "actions" ? (
              <>
                {/* 1-Tap Weather Override Card */}
                <section
                  className={`remote-weather-card ${
                    isManualWeather ? "is-override" : ""
                  }`}
                  aria-label="Sky and weather override"
                >
                  <div className="remote-weather-head">
                    <div className="remote-weather-title">
                      <span>Sky &amp; Weather</span>
                      <span
                        className={`remote-weather-badge ${
                          isManualWeather ? "is-manual" : ""
                        }`}
                      >
                        {isManualWeather
                          ? weatherRemaining
                            ? `Override · ${weatherRemaining} left`
                            : "Manual Override"
                          : `Live Auto · ${data.weather.conditionLabel}`}
                      </span>
                    </div>
                    <button
                      type="button"
                      className={`remote-weather-tune ${
                        weatherOptionsOpen ? "is-open" : ""
                      }`}
                      aria-expanded={weatherOptionsOpen}
                      onClick={() => setWeatherOptionsOpen((v) => !v)}
                    >
                      <SlidersHorizontal size={12} />
                      <span>Time &amp; Timer</span>
                    </button>
                  </div>

                  <div className="remote-weather-grid">
                    {WEATHER_BUTTONS.map((opt) => {
                      const isSelected =
                        opt.value === "auto"
                          ? !isManualWeather
                          : isManualWeather &&
                            data.hero.manualWeather === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={updatingWeather}
                          className={`remote-weather-pill ${
                            isSelected ? "is-active" : ""
                          }`}
                          onClick={() => {
                            if (opt.value === "auto") {
                              handleWeatherOverride(
                                { mode: "auto" },
                                "Weather: Auto Live"
                              );
                            } else {
                              handleWeatherOverride(
                                {
                                  mode: "manual",
                                  condition: opt.value,
                                  durationMinutes: weatherDuration,
                                },
                                `Weather: ${opt.label}${
                                  weatherDuration
                                    ? ` (${weatherDuration / 60}h)`
                                    : ""
                                }`
                              );
                            }
                          }}
                        >
                          <WeatherGlyph kind={opt.value} />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {weatherOptionsOpen && (
                    <div className="remote-weather-drawer">
                      <div className="remote-weather-row">
                        <small>Time of Day</small>
                        <div className="remote-weather-chips">
                          {TIME_BUTTONS.map((t) => {
                            const selected =
                              isManualWeather &&
                              (data.hero.manualTimeOfDay || "auto") === t.value;
                            return (
                              <button
                                key={t.value}
                                type="button"
                                disabled={updatingWeather}
                                className={`remote-chip ${
                                  selected ? "is-active" : ""
                                }`}
                                onClick={() =>
                                  handleWeatherOverride(
                                    {
                                      mode: "manual",
                                      condition: isManualWeather
                                        ? data.hero.manualWeather
                                        : data.weather.condition,
                                      timeOfDay: t.value,
                                      durationMinutes: weatherDuration,
                                    },
                                    `Sky Time: ${t.label}`
                                  )
                                }
                              >
                                {t.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="remote-weather-row">
                        <small>Auto-Reset Override</small>
                        <div className="remote-weather-chips">
                          {WEATHER_TIMERS.map((tm) => (
                            <button
                              key={String(tm.value)}
                              type="button"
                              disabled={updatingWeather}
                              className={`remote-chip ${
                                weatherDuration === tm.value ? "is-active" : ""
                              }`}
                              onClick={() => {
                                setWeatherDuration(tm.value);
                                if (isManualWeather) {
                                  handleWeatherOverride(
                                    {
                                      mode: "manual",
                                      condition: data.hero.manualWeather,
                                      durationMinutes: tm.value,
                                    },
                                    tm.value
                                      ? `Weather auto-resets in ${tm.label}`
                                      : "Weather override held until reset"
                                  );
                                }
                              }}
                            >
                              {tm.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </section>

                {/* Action Auto-Revert Timer Strip */}
                <div className="remote-bar" aria-label="Tap timer mode">
                  {DURATION_MODES.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      className={`remote-chip ${
                        durationMode === m.value ? "is-active" : ""
                      }`}
                      onClick={() => setDurationMode(m.value)}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="remote-grid">
                  {data.actions.map((action) => {
                    const isBusy = activatingId === action.id;
                    return (
                      <button
                        key={action.id}
                        type="button"
                        className="remote-action-tile"
                        disabled={isBusy}
                        style={
                          action.isLive
                            ? {
                                borderColor: action.accentColor,
                                boxShadow: `0 0 0 1px ${action.accentColor}, 0 12px 30px color-mix(in srgb, ${action.accentColor} 22%, transparent)`,
                              }
                            : undefined
                        }
                        onClick={() => handleTapAction(action)}
                      >
                        <div
                          className="remote-tile-art"
                          style={{
                            background: `radial-gradient(ellipse at 50% 85%, color-mix(in srgb, ${action.accentColor} 20%, transparent), transparent 66%), #101320`,
                          }}
                        >
                          <img src={action.imageUrl} alt={action.name} />
                          {action.isLive && (
                            <span
                              className="remote-tile-live"
                              style={{ background: action.accentColor }}
                            >
                              Live
                            </span>
                          )}
                          {action.defaultDurationMinutes && (
                            <span className="remote-tile-timer">
                              <Clock
                                size={9}
                                style={{ marginRight: 3, verticalAlign: -1 }}
                              />
                              {action.defaultDurationMinutes}m
                            </span>
                          )}
                        </div>
                        <div className="remote-tile-body">
                          <strong>
                            {isBusy ? "Switching…" : action.name}
                          </strong>
                          <span>{action.caption}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div>
                {enquiries.length === 0 ? (
                  <p
                    style={{
                      textAlign: "center",
                      color: "rgba(247,243,236,.55)",
                      marginTop: 32,
                    }}
                  >
                    No enquiries yet. New submissions appear here live.
                  </p>
                ) : (
                  enquiries.map((item) => (
                    <article
                      key={item.id}
                      className={`remote-enquiry ${
                        item.status === "new" ? "is-new" : ""
                      }`}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 8,
                          marginBottom: 6,
                        }}
                      >
                        <div>
                          <strong style={{ fontSize: 15 }}>{item.name}</strong>
                          <div
                            style={{
                              fontSize: 11,
                              color: "#e9b85e",
                              marginTop: 2,
                            }}
                          >
                            {item.project_type}
                            {item.budget ? ` · ${item.budget}` : ""}
                          </div>
                        </div>
                        <span
                          style={{
                            fontSize: 10,
                            textTransform: "uppercase",
                            letterSpacing: ".12em",
                            color:
                              item.status === "new"
                                ? "#ffda8a"
                                : "rgba(247,243,236,.5)",
                          }}
                        >
                          {item.status}
                        </span>
                      </div>

                      <p
                        style={{
                          margin: "6px 0 0",
                          fontSize: 13,
                          lineHeight: 1.6,
                          color: "rgba(247,243,236,.84)",
                          whiteSpace: "pre-wrap",
                        }}
                      >
                        {item.message}
                      </p>

                      <div className="remote-enquiry-actions">
                        <a
                          href={`mailto:${item.email}?subject=${encodeURIComponent(
                            `Re: ${item.project_type}`
                          )}`}
                          className="remote-btn remote-btn-gold"
                          onClick={() => {
                            if (item.status === "new") {
                              handleEnquiryStatus(item.id, "replied");
                            }
                          }}
                        >
                          <Mail size={13} /> Reply
                        </a>
                        {item.status === "new" && (
                          <button
                            type="button"
                            className="remote-btn"
                            onClick={() => handleEnquiryStatus(item.id, "read")}
                          >
                            <Check size={13} /> Mark Read
                          </button>
                        )}
                        <button
                          type="button"
                          className="remote-btn"
                          style={{ marginLeft: "auto", color: "#fca5a5" }}
                          aria-label={`Delete enquiry from ${item.name}`}
                          onClick={() => handleDeleteEnquiry(item.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            )}
          </>
        ) : null}
      </div>

      {/* Mobile Bottom Tab Bar */}
      {!authRequired && (
        <nav className="remote-tabs" aria-label="Mobile remote navigation">
          <div className="remote-tabs-inner">
            <button
              type="button"
              className={`remote-tab-btn ${tab === "actions" ? "is-active" : ""}`}
              onClick={() => setTab("actions")}
            >
              <Sparkles size={16} /> 1-Tap Actions
            </button>
            <button
              type="button"
              className={`remote-tab-btn ${
                tab === "enquiries" ? "is-active" : ""
              }`}
              onClick={() => setTab("enquiries")}
            >
              <Inbox size={16} /> Enquiries
              {unreadCount > 0 && (
                <span className="remote-unread-badge">{unreadCount}</span>
              )}
            </button>
          </div>
        </nav>
      )}

      {toast && (
        <div className="remote-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
