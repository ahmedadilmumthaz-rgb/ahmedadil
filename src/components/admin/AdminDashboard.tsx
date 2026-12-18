"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  FolderKanban,
  Images,
  Inbox,
  LogOut,
  Settings,
  Sparkles,
} from "lucide-react";
import HeroStudioTab from "./HeroStudioTab";
import ProjectsTab from "./ProjectsTab";
import GalleryTab from "./GalleryTab";
import EnquiriesTab from "./EnquiriesTab";
import SettingsTab from "./SettingsTab";
import type {
  Enquiry,
  GalleryItem,
  HeroAction,
  HeroState,
  Project,
  SiteSettings,
  WeatherSnapshot,
} from "@/lib/types";

interface Props {
  user: { name: string; email: string };
  initialHeroState: HeroState;
  initialActions: HeroAction[];
  initialProjects: Project[];
  initialGallery: GalleryItem[];
  initialSettings: SiteSettings;
  initialEnquiries: Enquiry[];
  initialWeather: WeatherSnapshot;
  storageStatus: {
    storage: "r2" | "local";
    configured: boolean;
    bucket: string | null;
    publicHost: string | null;
  };
}

type TabKey = "hero" | "projects" | "gallery" | "enquiries" | "settings";

export default function AdminDashboard({
  user,
  initialHeroState,
  initialActions,
  initialProjects,
  initialGallery,
  initialSettings,
  initialEnquiries,
  initialWeather,
  storageStatus,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("hero");
  const [heroState, setHeroState] = useState(initialHeroState);
  const [actions, setActions] = useState(initialActions);
  const [projects, setProjects] = useState(initialProjects);
  const [gallery, setGallery] = useState(initialGallery);
  const [settings, setSettings] = useState(initialSettings);
  const [enquiries, setEnquiries] = useState(initialEnquiries);
  const [weather, setWeather] = useState(initialWeather);
  const [toast, setToast] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? "" : prev));
    }, 3000);
  };

  const unreadCount = enquiries.filter((e) => e.status === "new").length;
  const activeAction =
    actions.find((a) => a.id === heroState.active_action_id) ?? actions[0];

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  };

  return (
    <div className="cms-root">
      <aside className="cms-sidebar">
        <Link href="/" className="cms-brand">
          <span className="cms-brand-mark">
            {settings.brand_logo_url ? (
              <img
                src={settings.brand_logo_url}
                alt={settings.brand_name}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "contain",
                  borderRadius: "50%",
                  padding: 4,
                }}
              />
            ) : (
              settings.brand_mark || "A"
            )}
          </span>
          <span className="cms-brand-copy">
            <strong>{settings.brand_name}</strong>
            <small>Studio CMS</small>
          </span>
        </Link>

        <nav className="cms-nav" aria-label="CMS navigation">
          <button
            type="button"
            className={`cms-nav-btn ${tab === "hero" ? "is-active" : ""}`}
            onClick={() => setTab("hero")}
          >
            <span className="cms-nav-left">
              <Sparkles size={16} /> Dynamic Hero
            </span>
          </button>

          <button
            type="button"
            className={`cms-nav-btn ${tab === "projects" ? "is-active" : ""}`}
            onClick={() => setTab("projects")}
          >
            <span className="cms-nav-left">
              <FolderKanban size={16} /> Projects
            </span>
            <span style={{ fontSize: 11, opacity: 0.55 }}>
              {projects.length}
            </span>
          </button>

          <button
            type="button"
            className={`cms-nav-btn ${tab === "gallery" ? "is-active" : ""}`}
            onClick={() => setTab("gallery")}
          >
            <span className="cms-nav-left">
              <Images size={16} /> Gallery
            </span>
            <span style={{ fontSize: 11, opacity: 0.55 }}>
              {gallery.length}
            </span>
          </button>

          <button
            type="button"
            className={`cms-nav-btn ${tab === "enquiries" ? "is-active" : ""}`}
            onClick={() => setTab("enquiries")}
          >
            <span className="cms-nav-left">
              <Inbox size={16} /> Enquiries
            </span>
            {unreadCount > 0 && (
              <span className="cms-badge">{unreadCount}</span>
            )}
          </button>

          <button
            type="button"
            className={`cms-nav-btn ${tab === "settings" ? "is-active" : ""}`}
            onClick={() => setTab("settings")}
          >
            <span className="cms-nav-left">
              <Settings size={16} /> Site & About
            </span>
          </button>
        </nav>

        <div className="cms-sidebar-footer">
          <div
            style={{
              fontSize: 11,
              color: storageStatus.configured
                ? "#86efac"
                : "rgba(247,243,236,.52)",
              padding: "0 4px 2px",
            }}
          >
            Storage:{" "}
            <strong>
              {storageStatus.configured
                ? `r2storage (${storageStatus.bucket})`
                : "Local Disk"}
            </strong>
          </div>
          <div style={{ fontSize: 11, color: "rgba(247,243,236,.48)", padding: "0 4px 4px" }}>
            Signed in as <strong style={{ color: "#f7f3ec" }}>{user.email}</strong>
          </div>
          <Link href="/" target="_blank" className="cms-link-pill">
            <ExternalLink size={14} /> Open Live Website
          </Link>
          <button
            type="button"
            className="cms-link-pill"
            onClick={handleLogout}
          >
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </aside>

      <main className="cms-main">
        <header className="cms-header">
          <div>
            <p className="cms-eyebrow">Ahmed Adil · Studio Control</p>
            <h1>
              {tab === "hero"
                ? "Dynamic Hero Studio"
                : tab === "projects"
                  ? "Projects Showcase"
                  : tab === "gallery"
                    ? "Visual Gallery"
                    : tab === "enquiries"
                      ? "Enquiries Inbox"
                      : "Site & About Settings"}
            </h1>
          </div>
        </header>

        <div className="cms-stats">
          <div className="cms-stat-card">
            <small>Live Character Action</small>
            <strong>{activeAction?.badge || "—"}</strong>
          </div>
          <div className="cms-stat-card">
            <small>Atmosphere ({weather.source})</small>
            <strong>
              {weather.timeLabel} · {weather.temperatureC}°C
            </strong>
          </div>
          <div className="cms-stat-card">
            <small>Published Projects</small>
            <strong>{projects.filter((p) => p.published).length}</strong>
          </div>
          <div className="cms-stat-card">
            <small>Unread Enquiries</small>
            <strong>{unreadCount}</strong>
          </div>
        </div>

        {tab === "hero" && (
          <HeroStudioTab
            heroState={heroState}
            actions={actions}
            weather={weather}
            onHeroStateChange={(next, nextWeather) => {
              setHeroState(next);
              setWeather(nextWeather);
            }}
            onActionsChange={setActions}
            notify={notify}
          />
        )}

        {tab === "projects" && (
          <ProjectsTab
            projects={projects}
            onProjectsChange={setProjects}
            notify={notify}
          />
        )}

        {tab === "gallery" && (
          <GalleryTab
            items={gallery}
            onItemsChange={setGallery}
            notify={notify}
          />
        )}

        {tab === "enquiries" && (
          <EnquiriesTab
            enquiries={enquiries}
            onEnquiriesChange={setEnquiries}
            notify={notify}
          />
        )}

        {tab === "settings" && (
          <SettingsTab
            settings={settings}
            onSettingsChange={setSettings}
            notify={notify}
          />
        )}
      </main>

      {toast && (
        <div className="cms-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
