import Database from "better-sqlite3";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { hashPassword } from "./password";
import { matchKnownMaldivesLocation } from "./locations";
import type {
  Enquiry,
  GalleryAspect,
  GalleryItem,
  HeroAction,
  HeroState,
  ManualTimeOfDay,
  Project,
  SiteSettings,
  WeatherCondition,
  WeatherMode,
} from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "portfolio.db");

let dbInstance: Database.Database | null = null;

function ensureDb(): Database.Database {
  if (dbInstance) return dbInstance;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  initializeSchema(db);
  seedDefaults(db);
  dbInstance = db;
  return db;
}

function ensureColumn(
  db: Database.Database,
  table: string,
  column: string,
  definition: string
) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as {
    name: string;
  }[];
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function initializeSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL DEFAULT 'Ahmed Adil',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS hero_actions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      badge TEXT NOT NULL,
      caption TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL,
      image_position TEXT NOT NULL DEFAULT 'bottom center',
      offset_x INTEGER NOT NULL DEFAULT 0,
      offset_y INTEGER NOT NULL DEFAULT 0,
      scale REAL NOT NULL DEFAULT 1.0,
      default_duration_minutes INTEGER DEFAULT NULL,
      accent_color TEXT NOT NULL DEFAULT '#f0b744',
      icon TEXT NOT NULL DEFAULT 'sparkles',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS hero_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      active_action_id INTEGER NOT NULL,
      fallback_action_id INTEGER DEFAULT NULL,
      action_expires_at TEXT NOT NULL DEFAULT '',
      custom_caption TEXT NOT NULL DEFAULT '',
      weather_mode TEXT NOT NULL DEFAULT 'auto',
      manual_time_of_day TEXT NOT NULL DEFAULT 'auto',
      manual_weather TEXT NOT NULL DEFAULT 'clear',
      weather_expires_at TEXT NOT NULL DEFAULT '',
      location_name TEXT NOT NULL DEFAULT 'Malé, Maldives',
      latitude REAL NOT NULL DEFAULT 4.1755,
      longitude REAL NOT NULL DEFAULT 73.5093,
      allow_visitor_preview INTEGER NOT NULL DEFAULT 1,
      webhook_token TEXT NOT NULL DEFAULT '',
      enquiry_webhook_url TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      year TEXT NOT NULL DEFAULT '2026',
      caption TEXT NOT NULL,
      description TEXT NOT NULL,
      case_study TEXT NOT NULL DEFAULT '',
      client TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT '',
      tags_json TEXT NOT NULL DEFAULT '[]',
      image_url TEXT NOT NULL,
      live_url TEXT NOT NULL DEFAULT '',
      repo_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      project_type TEXT NOT NULL,
      budget TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gallery_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Creative',
      image_url TEXT NOT NULL,
      aspect TEXT NOT NULL DEFAULT 'landscape',
      featured INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Idempotent column migrations for existing databases
  ensureColumn(db, "hero_actions", "offset_x", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "hero_actions", "offset_y", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "hero_actions", "scale", "REAL NOT NULL DEFAULT 1.0");
  ensureColumn(db, "hero_actions", "default_duration_minutes", "INTEGER DEFAULT NULL");
  ensureColumn(db, "hero_state", "fallback_action_id", "INTEGER DEFAULT NULL");
  ensureColumn(db, "hero_state", "action_expires_at", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "hero_state", "webhook_token", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "hero_state", "enquiry_webhook_url", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "hero_state", "weather_expires_at", "TEXT NOT NULL DEFAULT ''");
}

const DEFAULT_ACTIONS = [
  {
    slug: "planning",
    name: "Dreaming & Planning",
    badge: "Planning",
    caption: "Ideas into experiences",
    description: "Mapping out product architecture, brand strategy, and the next big build.",
    image_url: "/images/characters/planning.png",
    image_position: "bottom center",
    accent_color: "#f0b744",
    icon: "compass",
    sort_order: 1,
  },
  {
    slug: "coding",
    name: "Deep in Code",
    badge: "Coding",
    caption: "Shipping code & digital systems",
    description: "Heads down crafting clean interfaces, APIs, and resilient web apps.",
    image_url: "/images/characters/coding.png",
    image_position: "bottom center",
    accent_color: "#5fc1ff",
    icon: "code",
    sort_order: 2,
  },
  {
    slug: "remote",
    name: "Island Work Session",
    badge: "Ocean Desk",
    caption: "Building from the water's edge",
    description: "Working remotely with ocean breeze, laptop, and clear focus.",
    image_url: "/images/characters/remote.png",
    image_position: "bottom center",
    accent_color: "#f4a261",
    icon: "laptop",
    sort_order: 3,
  },
  {
    slug: "coffee",
    name: "Coffee Break",
    badge: "Coffee",
    caption: "Recharging with a fresh brew",
    description: "Stepping away for a cup of coffee and letting fresh ideas settle.",
    image_url: "/images/characters/coffee.png",
    image_position: "bottom center",
    accent_color: "#e9b85e",
    icon: "coffee",
    sort_order: 4,
  },
  {
    slug: "football",
    name: "On the Pitch",
    badge: "Football",
    caption: "Matchday energy & staying sharp",
    description: "Away from the keyboard — out on the grass playing football.",
    image_url: "/images/characters/football.png",
    image_position: "bottom center",
    accent_color: "#7dd3fc",
    icon: "trophy",
    sort_order: 5,
  },
  {
    slug: "fishing",
    name: "Out at Sea",
    badge: "Fishing",
    caption: "Chasing horizons in the Maldives",
    description: "Out on the open Indian Ocean fishing and resetting by the water.",
    image_url: "/images/characters/fishing.png",
    image_position: "bottom center",
    accent_color: "#38bdf8",
    icon: "anchor",
    sort_order: 6,
  },
];

const DEFAULT_PROJECTS = [
  {
    slug: "ocean-stories",
    title: "Ocean Stories",
    category: "Brand identity · 2026",
    year: "2026",
    caption: "A visual identity inspired by the sea.",
    description:
      "A complete creative direction for a coastal brand, combining a distinctive visual language with a warm, contemporary digital presence.",
    case_study:
      "Ocean Stories began as a cultural storytelling platform celebrating island craft and marine heritage across the Maldives.\n\nWe developed an editorial visual system rooted in deep ocean navies, sunlit gold highlights, and serene typographic hierarchy — paired with a custom interactive web showcase that adapts to coastal lighting.",
    client: "Ocean Stories Collective",
    role: "Brand Direction & Frontend Engineering",
    tags: ["Branding", "Art direction", "Digital"],
    image_url:
      "https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=900&q=85",
    live_url: "",
    repo_url: "",
    sort_order: 1,
  },
  {
    slug: "the-new-form",
    title: "The New Form",
    category: "Digital experience · 2026",
    year: "2026",
    caption: "A clearer way to experience the everyday.",
    description:
      "A considered digital experience focused on simplicity, strong typography and a smooth journey from discovery to action.",
    case_study:
      "Designed to remove friction from daily creative workflows, The New Form pairs crisp spatial layouts with fast full-stack engineering.\n\nEvery micro-interaction was tuned for clarity and calm speed, lifting user engagement while keeping the interface effortless on both desktop and mobile.",
    client: "New Form Studio",
    role: "UI/UX Design & Full-Stack Development",
    tags: ["UI / UX", "Web design", "Development"],
    image_url:
      "https://images.unsplash.com/photo-1511818966892-d7d671e672a2?auto=format&fit=crop&w=900&q=85",
    live_url: "",
    repo_url: "",
    sort_order: 2,
  },
  {
    slug: "island-living",
    title: "Island Living",
    category: "Campaign · 2025",
    year: "2025",
    caption: "Made for a slower kind of escape.",
    description:
      "A campaign concept built around place, atmosphere and storytelling, with imagery designed to make the destination feel tangible.",
    case_study:
      "Crafted for a boutique hospitality group in the Maldives, Island Living translates the quiet rhythm of atoll life into an atmospheric digital lookbook and booking journey.\n\nRich photography, editorial pacing, and tailored motion bring each island residence to life before guests ever step off the seaplane.",
    client: "Atoll Escapes Maldives",
    role: "Creative Direction & Web Experience",
    tags: ["Campaign", "Photography", "Creative"],
    image_url:
      "https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=900&q=85",
    live_url: "",
    repo_url: "",
    sort_order: 3,
  },
  {
    slug: "objects-and-space",
    title: "Objects & Space",
    category: "Interior · 2025",
    year: "2025",
    caption: "Quiet details. Strong character.",
    description:
      "An exploration of material, light and proportion, bringing a restrained visual system to a physical environment.",
    case_study:
      "Objects & Space is an architectural portfolio and digital monograph highlighting tactile surfaces, warm natural light, and sculptural furniture.\n\nBuilt with bespoke gallery transitions and CMS-powered curatorial tools so the studio can publish exhibitions effortlessly.",
    client: "Studio Koru",
    role: "Art Direction & Custom CMS",
    tags: ["Interior", "3D", "Visualisation"],
    image_url:
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85",
    live_url: "",
    repo_url: "",
    sort_order: 4,
  },
  {
    slug: "beyond-the-grid",
    title: "Beyond the Grid",
    category: "Editorial · 2025",
    year: "2025",
    caption: "A fresh perspective on familiar things.",
    description:
      "An editorial-led project that uses composition, contrast and an expressive image system to give the subject a new point of view.",
    case_study:
      "An interactive digital publication exploring architecture, visual culture, and modern software craft.\n\nCombining classic serif typography with kinetic 3D layout accents, Beyond the Grid turns long-form stories into memorable visual chapters.",
    client: "Independent Publication",
    role: "Editorial Design & Engineering",
    tags: ["Editorial", "Layout", "Art direction"],
    image_url:
      "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=900&q=85",
    live_url: "",
    repo_url: "",
    sort_order: 5,
  },
];

const DEFAULT_GALLERY_ITEMS: {
  title: string;
  caption: string;
  category: string;
  image_url: string;
  aspect: GalleryAspect;
  featured: number;
  sort_order: number;
}[] = [
  {
    title: "Golden Hour over Nellaidhoo",
    caption: "Warm dusk light stretching across the lagoon and palm silhouette.",
    category: "Atmosphere",
    image_url: "/images/backdrops/sunset-clear.jpg",
    aspect: "wide",
    featured: 1,
    sort_order: 1,
  },
  {
    title: "Late-Night Architecture",
    caption: "Quiet studio focus turning product ideas into living software.",
    category: "Digital Craft",
    image_url: "/images/hero/coding.jpg",
    aspect: "landscape",
    featured: 1,
    sort_order: 2,
  },
  {
    title: "Island Workspace",
    caption: "Working remotely where ocean breeze meets disciplined execution.",
    category: "Island Life",
    image_url: "/images/hero/remote.jpg",
    aspect: "landscape",
    featured: 1,
    sort_order: 3,
  },
  {
    title: "Ideas in Motion",
    caption: "Sketching concepts, business frameworks, and visual direction.",
    category: "Creative",
    image_url: "/images/hero/planning.jpg",
    aspect: "landscape",
    featured: 1,
    sort_order: 4,
  },
  {
    title: "Starlit Reef Horizon",
    caption: "Clear tropical night sky above calm Maldivian waters.",
    category: "Atmosphere",
    image_url: "/images/backdrops/night-clear.jpg",
    aspect: "landscape",
    featured: 1,
    sort_order: 5,
  },
  {
    title: "Evening Kickoff",
    caption: "Community football under island floodlights after hours.",
    category: "Island Life",
    image_url: "/images/hero/football.jpg",
    aspect: "landscape",
    featured: 0,
    sort_order: 6,
  },
  {
    title: "First Light at Dawn",
    caption: "Soft morning amber breaking over an empty turquoise shore.",
    category: "Atmosphere",
    image_url: "/images/backdrops/dawn-clear.jpg",
    aspect: "wide",
    featured: 0,
    sort_order: 7,
  },
  {
    title: "Out on the Horizon",
    caption: "Saltwater reset far from notifications and screens.",
    category: "Island Life",
    image_url: "/images/hero/fishing.jpg",
    aspect: "wide",
    featured: 0,
    sort_order: 8,
  },
  {
    title: "Coffee & Notes",
    caption: "Pause, reflect, and refine the details that make work memorable.",
    category: "Creative",
    image_url: "/images/hero/coffee.jpg",
    aspect: "landscape",
    featured: 0,
    sort_order: 9,
  },
];

export const DEFAULT_SETTINGS: SiteSettings = {
  brand_name: "Ahmed Adil",
  brand_mark: "A",
  brand_logo_url: "",
  hero_eyebrow: "Independent creative entrepreneur · Maldives",
  hero_first_name: "Ahmed",
  hero_last_name: "Adil.",
  hero_roles: ["Business Support", "Creative Design", "Digital Solutions"],
  hero_intro:
    "I turn ideas into practical solutions, helping individuals and businesses get started, get noticed and work smarter.",
  hero_primary_cta: "Explore My Work",
  hero_secondary_cta: "More About Me",
  work_eyebrow: "Selected work · 2024 — 2026",
  work_heading: "Ideas brought to life.",
  work_intro:
    "A collection of businesses, creative projects and digital experiences shaped by curiosity, experimentation and a passion for making things happen.",
  about_eyebrow: "My approach",
  about_heading: "Think beyond boundaries. Make things happen.",
  about_bio:
    "I'm Ahmed Adil, an independent creative entrepreneur from the Maldives. I enjoy exploring ideas, connecting different disciplines and finding practical ways to turn possibilities into reality.\n\nMy work sits at the intersection of business, creativity and technology. From helping someone establish a business to developing digital platforms, creating visual identities and exploring new ideas with AI, I enjoy being involved in the entire journey.\n\nI believe good ideas deserve more than just imagination. They need direction, creativity and the determination to make them happen.",
  about_capabilities_eyebrow: "What I bring to the table",
  about_principles: [
    {
      title: "Business Support",
      detail:
        "Helping individuals and businesses navigate the practical side of getting started and staying organized.",
    },
    {
      title: "Creative Design",
      detail:
        "Turning ideas into visual identities, graphics and designs that communicate with purpose.",
    },
    {
      title: "Digital Solutions",
      detail:
        "Creating websites, applications and digital experiences that solve real-world problems.",
    },
    {
      title: "Innovation",
      detail:
        "Exploring AI, automation and emerging technologies to find smarter ways of working.",
    },
  ],
  about_capabilities: [
    {
      title: "Business & Administration",
      items: [
        "Business Registration",
        "GST Filing & Tax Administration",
        "Xpat Portal Assistance",
        "Business Documentation & Administrative Support",
      ],
    },
    {
      title: "Creative & Visual Design",
      items: [
        "Brand Identity & Logo Design",
        "Graphic & Print Design",
        "Custom Jersey & Apparel Design",
        "Digital Artwork & Visual Communication",
      ],
    },
    {
      title: "Digital & Technology",
      items: [
        "Website Design & Development",
        "Business Applications & Platforms",
        "SaaS Product Concepts",
        "Workflow Automation & AI-assisted Solutions",
      ],
    },
    {
      title: "Strategy & Innovation",
      items: [
        "Digital Transformation",
        "Business Process Improvement",
        "Idea Development & Prototyping",
        "Exploring New Technologies",
      ],
    },
  ],
  contact_eyebrow: "The next chapter starts here",
  contact_heading: "Have something good in mind?",
  contact_intro:
    "Have a business idea, a creative project, or simply something you'd like to make easier?\n\nWhether you need help getting started, bringing a design to life or turning an idea into a digital solution, I'd love to hear about it.",
  contact_aside_intro:
    "Good things often begin with a conversation. Tell me what you're thinking, and let's explore what we can make happen.",
  contact_form_heading: "Let's talk details.",
  contact_form_subtitle:
    "Tell me a little about your project or what you need help with.",
  contact_email: "hello@ahmedadil.mv",
  contact_location: "Maldives · Working worldwide",
  contact_response_time: "Within 1–2 business days",
  availability_text: "Open to projects",
  availability_open: 1,
  enquiry_service_types: [
    "Business Support & Administration",
    "Creative & Visual Design",
    "Custom Jersey / Apparel Design",
    "Website / Digital Solution",
    "Workflow Automation / AI",
    "Strategy & Collaboration",
    "Something else",
  ],
  enquiry_budget_mode: "options",
  enquiry_budget_options: [
    "Under $500",
    "$500 – $1,500",
    "$1,500 – $5,000",
    "$5,000+",
    "Let's discuss",
  ],
  enquiry_budget_placeholder: "e.g. MVR 10,000 or $1,000",
  social_github: "https://github.com/",
  social_linkedin: "https://www.linkedin.com/",
  social_behance: "https://www.behance.net/",
  social_instagram: "https://www.instagram.com/",
  social_links: [
    {
      id: "social-github",
      label: "GitHub",
      url: "https://github.com/",
      icon: "github",
      enabled: true,
      placement: "both",
    },
    {
      id: "social-linkedin",
      label: "LinkedIn",
      url: "https://www.linkedin.com/",
      icon: "linkedin",
      enabled: true,
      placement: "both",
    },
    {
      id: "social-behance",
      label: "Behance",
      url: "https://www.behance.net/",
      icon: "behance",
      enabled: true,
      placement: "both",
    },
    {
      id: "social-instagram",
      label: "Instagram",
      url: "https://www.instagram.com/",
      icon: "instagram",
      enabled: true,
      placement: "both",
    },
  ],
  footer_name: "Ahmed Adil · Independent Creative Entrepreneur",
  footer_tagline: "Business | Creative | Digital",
  footer_note: "Based in the Maldives. Always exploring what's possible.",
};

function seedDefaults(db: Database.Database) {
  const adminCount = db
    .prepare("SELECT COUNT(*) as count FROM admin_users")
    .get() as { count: number };
  if (adminCount.count === 0) {
    const envEmail = process.env.CMS_ADMIN_EMAIL?.trim().toLowerCase();
    const envPassword = process.env.CMS_ADMIN_PASSWORD;
    if (envEmail && envPassword && envPassword.length >= 6) {
      db.prepare(
        "INSERT INTO admin_users (email, password_hash, name) VALUES (?, ?, ?)"
      ).run(envEmail, hashPassword(envPassword), "Ahmed Adil");
    } else if (process.env.NODE_ENV !== "production") {
      // Dev-only bootstrap when no env vars are provided
      db.prepare(
        "INSERT INTO admin_users (email, password_hash, name) VALUES (?, ?, ?)"
      ).run("admin@ahmedadil.mv", hashPassword("admin123"), "Ahmed Adil");
    } else {
      console.warn(
        "[CMS] No admin user configured. Run `npm run admin:setup` or set CMS_ADMIN_EMAIL & CMS_ADMIN_PASSWORD."
      );
    }
  }

  const actionCount = db
    .prepare("SELECT COUNT(*) as count FROM hero_actions")
    .get() as { count: number };
  if (actionCount.count === 0) {
    const insertAction = db.prepare(`
      INSERT INTO hero_actions
      (slug, name, badge, caption, description, image_url, image_position, accent_color, icon, sort_order)
      VALUES (@slug, @name, @badge, @caption, @description, @image_url, @image_position, @accent_color, @icon, @sort_order)
    `);
    const tx = db.transaction(() => {
      for (const action of DEFAULT_ACTIONS) {
        insertAction.run(action);
      }
    });
    tx();
  }

  // Migrate any legacy baked-background hero image URLs to transparent character PNGs
  const migrateAction = db.prepare(
    "UPDATE hero_actions SET image_url = ?, image_position = 'bottom center', updated_at = datetime('now') WHERE image_url = ?"
  );
  const legacyPairs: [string, string][] = [
    ["/images/hero/planning.jpg", "/images/characters/planning.png"],
    ["/images/hero/coding.jpg", "/images/characters/coding.png"],
    ["/images/hero/remote.jpg", "/images/characters/remote.png"],
    ["/images/hero/coffee.jpg", "/images/characters/coffee.png"],
    ["/images/hero/football.jpg", "/images/characters/football.png"],
    ["/images/hero/fishing.jpg", "/images/characters/fishing.png"],
  ];
  for (const [oldUrl, newUrl] of legacyPairs) {
    migrateAction.run(newUrl, oldUrl);
  }

  // Ensure sensible default auto-revert timers for short-lived actions
  db.prepare(
    "UPDATE hero_actions SET default_duration_minutes = 45 WHERE slug = 'coffee' AND default_duration_minutes IS NULL"
  ).run();
  db.prepare(
    "UPDATE hero_actions SET default_duration_minutes = 90 WHERE slug = 'football' AND default_duration_minutes IS NULL"
  ).run();
  db.prepare(
    "UPDATE hero_actions SET default_duration_minutes = 180 WHERE slug = 'fishing' AND default_duration_minutes IS NULL"
  ).run();

  const stateRow = db
    .prepare(
      "SELECT id, fallback_action_id, webhook_token, location_name, latitude, longitude FROM hero_state WHERE id = 1"
    )
    .get() as
    | {
        id: number;
        fallback_action_id: number | null;
        webhook_token: string;
        location_name: string;
        latitude: number;
        longitude: number;
      }
    | undefined;
  if (!stateRow) {
    const firstAction = db
      .prepare("SELECT id FROM hero_actions ORDER BY sort_order ASC, id ASC LIMIT 1")
      .get() as { id: number } | undefined;
    const token = crypto.randomBytes(20).toString("hex");
    const previewDefault = process.env.NODE_ENV === "production" ? 0 : 1;
    db.prepare(`
      INSERT INTO hero_state
      (id, active_action_id, fallback_action_id, action_expires_at, custom_caption, weather_mode, manual_time_of_day, manual_weather, location_name, latitude, longitude, allow_visitor_preview, webhook_token)
      VALUES (1, ?, ?, '', '', 'auto', 'sunset', 'clear', 'Nellaidhoo, Maldives', 6.7151, 72.9468, ?, ?)
    `).run(firstAction?.id ?? 1, firstAction?.id ?? 1, previewDefault, token);
  } else {
    if (!stateRow.webhook_token) {
      const token = crypto.randomBytes(20).toString("hex");
      db.prepare("UPDATE hero_state SET webhook_token = ? WHERE id = 1").run(token);
    }
    if (stateRow.fallback_action_id === null) {
      const firstAction = db
        .prepare("SELECT id FROM hero_actions ORDER BY sort_order ASC, id ASC LIMIT 1")
        .get() as { id: number } | undefined;
      if (firstAction) {
        db.prepare("UPDATE hero_state SET fallback_action_id = ? WHERE id = 1").run(
          firstAction.id
        );
      }
    }
    // Fix coordinates if location_name was changed to a specific island while coords stayed on default Malé
    const isDefaultMaleCoords =
      Math.abs(stateRow.latitude - 4.1755) < 0.001 &&
      Math.abs(stateRow.longitude - 73.5093) < 0.001;
    if (isDefaultMaleCoords && stateRow.location_name) {
      const matched = matchKnownMaldivesLocation(stateRow.location_name);
      if (
        matched &&
        (Math.abs(matched.latitude - 4.1755) > 0.01 ||
          Math.abs(matched.longitude - 73.5093) > 0.01)
      ) {
        db.prepare(
          "UPDATE hero_state SET latitude = ?, longitude = ?, updated_at = datetime('now') WHERE id = 1"
        ).run(matched.latitude, matched.longitude);
      }
    }
  }

  const projectCount = db
    .prepare("SELECT COUNT(*) as count FROM projects")
    .get() as { count: number };
  if (projectCount.count === 0) {
    const insertProject = db.prepare(`
      INSERT INTO projects
      (slug, title, category, year, caption, description, case_study, client, role, tags_json, image_url, live_url, repo_url, sort_order, published)
      VALUES (@slug, @title, @category, @year, @caption, @description, @case_study, @client, @role, @tags_json, @image_url, @live_url, @repo_url, @sort_order, 1)
    `);
    const tx = db.transaction(() => {
      for (const p of DEFAULT_PROJECTS) {
        insertProject.run({ ...p, tags_json: JSON.stringify(p.tags) });
      }
    });
    tx();
  }

  const galleryCount = db
    .prepare("SELECT COUNT(*) as count FROM gallery_items")
    .get() as { count: number };
  if (galleryCount.count === 0) {
    const insertGallery = db.prepare(`
      INSERT INTO gallery_items
      (title, caption, category, image_url, aspect, featured, sort_order, published)
      VALUES (@title, @caption, @category, @image_url, @aspect, @featured, @sort_order, 1)
    `);
    const tx = db.transaction(() => {
      for (const item of DEFAULT_GALLERY_ITEMS) {
        insertGallery.run(item);
      }
    });
    tx();
  }

  const settingsCount = db
    .prepare("SELECT COUNT(*) as count FROM site_settings")
    .get() as { count: number };
  if (settingsCount.count === 0) {
    const insertSetting = db.prepare(
      "INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)"
    );
    const tx = db.transaction(() => {
      for (const [key, val] of Object.entries(DEFAULT_SETTINGS)) {
        insertSetting.run(key, JSON.stringify(val));
      }
    });
    tx();
  }
}

export function getDb(): Database.Database {
  return ensureDb();
}

export function getSiteSettings(): SiteSettings {
  const db = ensureDb();
  const rows = db
    .prepare("SELECT key, value FROM site_settings")
    .all() as { key: string; value: string }[];
  const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  let hasSavedSocialLinks = false;
  for (const row of rows) {
    if (row.key === "social_links") hasSavedSocialLinks = true;
    try {
      merged[row.key] = JSON.parse(row.value);
    } catch {
      merged[row.key] = row.value;
    }
  }
  // Smooth migration from legacy 4 social fields if social_links hasn't been saved yet
  if (!hasSavedSocialLinks) {
    const legacy: SiteSettings["social_links"] = [];
    if (merged.social_github) {
      legacy.push({
        id: "social-github",
        label: "GitHub",
        url: String(merged.social_github),
        icon: "github",
        enabled: true,
        placement: "both",
      });
    }
    if (merged.social_linkedin) {
      legacy.push({
        id: "social-linkedin",
        label: "LinkedIn",
        url: String(merged.social_linkedin),
        icon: "linkedin",
        enabled: true,
        placement: "both",
      });
    }
    if (merged.social_behance) {
      legacy.push({
        id: "social-behance",
        label: "Behance",
        url: String(merged.social_behance),
        icon: "behance",
        enabled: true,
        placement: "both",
      });
    }
    if (merged.social_instagram) {
      legacy.push({
        id: "social-instagram",
        label: "Instagram",
        url: String(merged.social_instagram),
        icon: "instagram",
        enabled: true,
        placement: "both",
      });
    }
    if (legacy.length > 0) {
      merged.social_links = legacy;
    }
  }
  return merged as unknown as SiteSettings;
}

export function updateSiteSettings(partial: Partial<SiteSettings>): SiteSettings {
  const db = ensureDb();
  const upsert = db.prepare(
    "INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  );
  const validKeys = new Set(Object.keys(DEFAULT_SETTINGS));
  const tx = db.transaction(() => {
    for (const [key, val] of Object.entries(partial)) {
      if (validKeys.has(key) && val !== undefined) {
        upsert.run(key, JSON.stringify(val));
      }
    }
  });
  tx();
  return getSiteSettings();
}

export function getHeroActions(includeInactive = false): HeroAction[] {
  const db = ensureDb();
  const query = includeInactive
    ? "SELECT * FROM hero_actions ORDER BY sort_order ASC, id ASC"
    : "SELECT * FROM hero_actions WHERE is_active = 1 ORDER BY sort_order ASC, id ASC";
  return db.prepare(query).all() as HeroAction[];
}

export function getHeroActionById(id: number): HeroAction | undefined {
  const db = ensureDb();
  return db
    .prepare("SELECT * FROM hero_actions WHERE id = ?")
    .get(id) as HeroAction | undefined;
}

export function getHeroActionBySlugOrId(
  slugOrId: string | number
): HeroAction | undefined {
  const db = ensureDb();
  if (typeof slugOrId === "number" || /^\d+$/.test(String(slugOrId))) {
    return getHeroActionById(Number(slugOrId));
  }
  return db
    .prepare("SELECT * FROM hero_actions WHERE LOWER(slug) = LOWER(?)")
    .get(String(slugOrId).trim()) as HeroAction | undefined;
}

export function createHeroAction(input: {
  slug: string;
  name: string;
  badge: string;
  caption: string;
  description?: string;
  image_url: string;
  image_position?: string;
  offset_x?: number;
  offset_y?: number;
  scale?: number;
  default_duration_minutes?: number | null;
  accent_color?: string;
  icon?: string;
  sort_order?: number;
}): HeroAction {
  const db = ensureDb();
  const maxOrder = db
    .prepare("SELECT COALESCE(MAX(sort_order), 0) as m FROM hero_actions")
    .get() as { m: number };
  const result = db
    .prepare(`
      INSERT INTO hero_actions
      (slug, name, badge, caption, description, image_url, image_position, offset_x, offset_y, scale, default_duration_minutes, accent_color, icon, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      input.slug,
      input.name,
      input.badge.slice(0, 16),
      input.caption,
      input.description ?? "",
      input.image_url,
      input.image_position ?? "bottom center",
      Math.round(input.offset_x ?? 0),
      Math.round(input.offset_y ?? 0),
      Number(input.scale ?? 1.0),
      input.default_duration_minutes ?? null,
      input.accent_color ?? "#f0b744",
      input.icon ?? "sparkles",
      input.sort_order ?? maxOrder.m + 1
    );
  return getHeroActionById(Number(result.lastInsertRowid))!;
}

export function updateHeroAction(
  id: number,
  input: Partial<Omit<HeroAction, "id" | "created_at" | "updated_at">>
): HeroAction | undefined {
  const db = ensureDb();
  const existing = getHeroActionById(id);
  if (!existing) return undefined;
  const cleaned = Object.fromEntries(
    Object.entries(input).filter(([, v]) => v !== undefined)
  );
  const merged = { ...existing, ...cleaned };
  db.prepare(`
    UPDATE hero_actions
    SET slug = ?, name = ?, badge = ?, caption = ?, description = ?,
        image_url = ?, image_position = ?, offset_x = ?, offset_y = ?, scale = ?,
        default_duration_minutes = ?, accent_color = ?, icon = ?,
        sort_order = ?, is_active = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    merged.slug,
    merged.name,
    String(merged.badge).slice(0, 16),
    merged.caption,
    merged.description,
    merged.image_url,
    merged.image_position,
    Math.round(Number(merged.offset_x) || 0),
    Math.round(Number(merged.offset_y) || 0),
    Number(merged.scale) || 1.0,
    merged.default_duration_minutes === null ||
      merged.default_duration_minutes === undefined ||
      Number(merged.default_duration_minutes) <= 0
      ? null
      : Math.round(Number(merged.default_duration_minutes)),
    merged.accent_color,
    merged.icon,
    merged.sort_order,
    merged.is_active,
    id
  );
  return getHeroActionById(id);
}

export function deleteHeroAction(id: number): boolean {
  const db = ensureDb();
  const count = db
    .prepare("SELECT COUNT(*) as c FROM hero_actions")
    .get() as { c: number };
  if (count.c <= 1) return false;
  const info = db.prepare("DELETE FROM hero_actions WHERE id = ?").run(id);
  if (info.changes > 0) {
    const state = getHeroState();
    const fallback = db
      .prepare("SELECT id FROM hero_actions ORDER BY sort_order ASC, id ASC LIMIT 1")
      .get() as { id: number } | undefined;
    if (fallback) {
      if (state.active_action_id === id) {
        updateHeroState({ active_action_id: fallback.id, action_expires_at: "" });
      }
      if (state.fallback_action_id === id) {
        updateHeroState({ fallback_action_id: fallback.id });
      }
    }
    return true;
  }
  return false;
}

export function getHeroState(): HeroState {
  const db = ensureDb();
  let row = db
    .prepare("SELECT * FROM hero_state WHERE id = 1")
    .get() as HeroState;

  if (!row) return row;

  let mutated = false;

  // Auto-revert expired temporary action back to fallback_action_id
  if (row.action_expires_at) {
    const expiryMs = Date.parse(row.action_expires_at);
    if (Number.isFinite(expiryMs) && Date.now() >= expiryMs) {
      const targetId =
        row.fallback_action_id && getHeroActionById(row.fallback_action_id)
          ? row.fallback_action_id
          : row.active_action_id;
      db.prepare(`
        UPDATE hero_state
        SET active_action_id = ?,
            action_expires_at = '',
            custom_caption = '',
            updated_at = datetime('now')
        WHERE id = 1
      `).run(targetId);
      mutated = true;
    }
  }

  // Auto-revert expired manual weather override back to live auto weather
  if (row.weather_mode === "manual" && row.weather_expires_at) {
    const weatherExpiryMs = Date.parse(row.weather_expires_at);
    if (Number.isFinite(weatherExpiryMs) && Date.now() >= weatherExpiryMs) {
      db.prepare(`
        UPDATE hero_state
        SET weather_mode = 'auto',
            weather_expires_at = '',
            updated_at = datetime('now')
        WHERE id = 1
      `).run();
      mutated = true;
    }
  }

  if (mutated) {
    row = db
      .prepare("SELECT * FROM hero_state WHERE id = 1")
      .get() as HeroState;
  }
  return row;
}

export function updateHeroState(input: {
  active_action_id?: number;
  fallback_action_id?: number | null;
  action_expires_at?: string;
  custom_caption?: string;
  weather_mode?: WeatherMode;
  manual_time_of_day?: ManualTimeOfDay;
  manual_weather?: WeatherCondition;
  weather_expires_at?: string;
  location_name?: string;
  latitude?: number;
  longitude?: number;
  allow_visitor_preview?: number;
  enquiry_webhook_url?: string;
}): HeroState {
  const db = ensureDb();
  const current = getHeroState();
  const cleaned = Object.fromEntries(
    Object.entries(input).filter(([, v]) => v !== undefined)
  );
  const next = { ...current, ...cleaned };
  db.prepare(`
    UPDATE hero_state
    SET active_action_id = ?,
        fallback_action_id = ?,
        action_expires_at = ?,
        custom_caption = ?,
        weather_mode = ?,
        manual_time_of_day = ?,
        manual_weather = ?,
        weather_expires_at = ?,
        location_name = ?,
        latitude = ?,
        longitude = ?,
        allow_visitor_preview = ?,
        enquiry_webhook_url = ?,
        updated_at = datetime('now')
    WHERE id = 1
  `).run(
    next.active_action_id,
    next.fallback_action_id ?? null,
    next.action_expires_at ?? "",
    next.custom_caption,
    next.weather_mode,
    next.manual_time_of_day,
    next.manual_weather,
    next.weather_expires_at ?? "",
    next.location_name,
    next.latitude,
    next.longitude,
    next.allow_visitor_preview,
    next.enquiry_webhook_url ?? ""
  );
  return getHeroState();
}

export function rotateWebhookToken(): HeroState {
  const db = ensureDb();
  const token = crypto.randomBytes(20).toString("hex");
  db.prepare(
    "UPDATE hero_state SET webhook_token = ?, updated_at = datetime('now') WHERE id = 1"
  ).run(token);
  return getHeroState();
}

interface ProjectRow {
  id: number;
  slug: string;
  title: string;
  category: string;
  year: string;
  caption: string;
  description: string;
  case_study: string;
  client: string;
  role: string;
  tags_json: string;
  image_url: string;
  live_url: string;
  repo_url: string;
  sort_order: number;
  published: number;
  created_at: string;
  updated_at: string;
}

function mapProject(row: ProjectRow): Project {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(row.tags_json);
    if (Array.isArray(parsed)) tags = parsed.map(String);
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category,
    year: row.year,
    caption: row.caption,
    description: row.description,
    case_study: row.case_study,
    client: row.client,
    role: row.role,
    tags,
    image_url: row.image_url,
    live_url: row.live_url,
    repo_url: row.repo_url,
    sort_order: row.sort_order,
    published: row.published,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function getProjects(includeDrafts = false): Project[] {
  const db = ensureDb();
  const query = includeDrafts
    ? "SELECT * FROM projects ORDER BY sort_order ASC, id DESC"
    : "SELECT * FROM projects WHERE published = 1 ORDER BY sort_order ASC, id DESC";
  const rows = db.prepare(query).all() as ProjectRow[];
  return rows.map(mapProject);
}

export function getProjectById(id: number): Project | undefined {
  const db = ensureDb();
  const row = db
    .prepare("SELECT * FROM projects WHERE id = ?")
    .get(id) as ProjectRow | undefined;
  return row ? mapProject(row) : undefined;
}

export function createProject(input: {
  slug: string;
  title: string;
  category: string;
  year?: string;
  caption: string;
  description: string;
  case_study?: string;
  client?: string;
  role?: string;
  tags?: string[];
  image_url: string;
  live_url?: string;
  repo_url?: string;
  sort_order?: number;
  published?: number;
}): Project {
  const db = ensureDb();
  const maxOrder = db
    .prepare("SELECT COALESCE(MAX(sort_order), 0) as m FROM projects")
    .get() as { m: number };
  const result = db
    .prepare(`
      INSERT INTO projects
      (slug, title, category, year, caption, description, case_study, client, role, tags_json, image_url, live_url, repo_url, sort_order, published)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      input.slug,
      input.title,
      input.category,
      input.year ?? String(new Date().getFullYear()),
      input.caption,
      input.description,
      input.case_study ?? "",
      input.client ?? "",
      input.role ?? "",
      JSON.stringify(input.tags ?? []),
      input.image_url,
      input.live_url ?? "",
      input.repo_url ?? "",
      input.sort_order ?? maxOrder.m + 1,
      input.published ?? 1
    );
  return getProjectById(Number(result.lastInsertRowid))!;
}

export function updateProject(
  id: number,
  input: Partial<Omit<Project, "id" | "created_at" | "updated_at">>
): Project | undefined {
  const db = ensureDb();
  const existing = getProjectById(id);
  if (!existing) return undefined;
  const cleaned = Object.fromEntries(
    Object.entries(input).filter(([, v]) => v !== undefined)
  );
  const merged = { ...existing, ...cleaned };
  db.prepare(`
    UPDATE projects
    SET slug = ?, title = ?, category = ?, year = ?, caption = ?,
        description = ?, case_study = ?, client = ?, role = ?, tags_json = ?,
        image_url = ?, live_url = ?, repo_url = ?, sort_order = ?, published = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    merged.slug,
    merged.title,
    merged.category,
    merged.year,
    merged.caption,
    merged.description,
    merged.case_study,
    merged.client,
    merged.role,
    JSON.stringify(merged.tags),
    merged.image_url,
    merged.live_url,
    merged.repo_url,
    merged.sort_order,
    merged.published,
    id
  );
  return getProjectById(id);
}

export function deleteProject(id: number): boolean {
  const db = ensureDb();
  const info = db.prepare("DELETE FROM projects WHERE id = ?").run(id);
  return info.changes > 0;
}

export function getGalleryItems(options?: {
  includeDrafts?: boolean;
  featuredOnly?: boolean;
  limit?: number;
}): GalleryItem[] {
  const db = ensureDb();
  const clauses: string[] = [];
  if (!options?.includeDrafts) {
    clauses.push("published = 1");
  }
  if (options?.featuredOnly) {
    clauses.push("featured = 1");
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const limitSql =
    options?.limit && options.limit > 0 ? `LIMIT ${Math.floor(options.limit)}` : "";
  return db
    .prepare(
      `SELECT * FROM gallery_items ${where} ORDER BY sort_order ASC, id DESC ${limitSql}`
    )
    .all() as GalleryItem[];
}

export function getGalleryItemById(id: number): GalleryItem | undefined {
  const db = ensureDb();
  return db
    .prepare("SELECT * FROM gallery_items WHERE id = ?")
    .get(id) as GalleryItem | undefined;
}

export function createGalleryItem(input: {
  title: string;
  caption?: string;
  category?: string;
  image_url: string;
  aspect?: GalleryAspect;
  featured?: number;
  sort_order?: number;
  published?: number;
}): GalleryItem {
  const db = ensureDb();
  const maxOrder = db
    .prepare("SELECT COALESCE(MAX(sort_order), 0) as m FROM gallery_items")
    .get() as { m: number };
  const validAspects: GalleryAspect[] = ["landscape", "wide", "square", "portrait"];
  const aspect: GalleryAspect =
    input.aspect && validAspects.includes(input.aspect)
      ? input.aspect
      : "landscape";
  const result = db
    .prepare(`
      INSERT INTO gallery_items
      (title, caption, category, image_url, aspect, featured, sort_order, published)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      input.title.trim(),
      (input.caption ?? "").trim(),
      (input.category ?? "Creative").trim() || "Creative",
      input.image_url.trim(),
      aspect,
      input.featured ?? 1,
      input.sort_order ?? maxOrder.m + 1,
      input.published ?? 1
    );
  return getGalleryItemById(Number(result.lastInsertRowid))!;
}

export function updateGalleryItem(
  id: number,
  input: Partial<Omit<GalleryItem, "id" | "created_at" | "updated_at">>
): GalleryItem | undefined {
  const db = ensureDb();
  const existing = getGalleryItemById(id);
  if (!existing) return undefined;
  const cleaned = Object.fromEntries(
    Object.entries(input).filter(([, v]) => v !== undefined)
  );
  const merged = { ...existing, ...cleaned };
  const validAspects: GalleryAspect[] = ["landscape", "wide", "square", "portrait"];
  const aspect: GalleryAspect = validAspects.includes(
    merged.aspect as GalleryAspect
  )
    ? (merged.aspect as GalleryAspect)
    : existing.aspect;

  db.prepare(`
    UPDATE gallery_items
    SET title = ?, caption = ?, category = ?, image_url = ?, aspect = ?,
        featured = ?, sort_order = ?, published = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    String(merged.title).trim(),
    String(merged.caption ?? "").trim(),
    String(merged.category ?? "Creative").trim() || "Creative",
    String(merged.image_url).trim(),
    aspect,
    Number(merged.featured) ? 1 : 0,
    Number(merged.sort_order) || 0,
    Number(merged.published) ? 1 : 0,
    id
  );
  return getGalleryItemById(id);
}

export function deleteGalleryItem(id: number): boolean {
  const db = ensureDb();
  const info = db.prepare("DELETE FROM gallery_items WHERE id = ?").run(id);
  return info.changes > 0;
}

export function getEnquiries(): Enquiry[] {
  const db = ensureDb();
  return db
    .prepare("SELECT * FROM enquiries ORDER BY created_at DESC, id DESC")
    .all() as Enquiry[];
}

export function createEnquiry(input: {
  name: string;
  email: string;
  project_type: string;
  budget?: string;
  message: string;
}): Enquiry {
  const db = ensureDb();
  const result = db
    .prepare(
      "INSERT INTO enquiries (name, email, project_type, budget, message, status) VALUES (?, ?, ?, ?, ?, 'new')"
    )
    .run(
      input.name.trim(),
      input.email.trim(),
      input.project_type.trim(),
      (input.budget ?? "").trim(),
      input.message.trim()
    );
  return db
    .prepare("SELECT * FROM enquiries WHERE id = ?")
    .get(Number(result.lastInsertRowid)) as Enquiry;
}

export function updateEnquiryStatus(
  id: number,
  status: Enquiry["status"]
): Enquiry | undefined {
  const db = ensureDb();
  db.prepare("UPDATE enquiries SET status = ? WHERE id = ?").run(status, id);
  return db
    .prepare("SELECT * FROM enquiries WHERE id = ?")
    .get(id) as Enquiry | undefined;
}

export function deleteEnquiry(id: number): boolean {
  const db = ensureDb();
  const info = db.prepare("DELETE FROM enquiries WHERE id = ?").run(id);
  return info.changes > 0;
}

export function getAdminByEmail(email: string) {
  const db = ensureDb();
  return db
    .prepare("SELECT * FROM admin_users WHERE email = ?")
    .get(email.toLowerCase()) as
    | { id: number; email: string; password_hash: string; name: string }
    | undefined;
}

export function updateAdminPassword(userId: number, newPassword: string) {
  const db = ensureDb();
  db.prepare(
    "UPDATE admin_users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(hashPassword(newPassword), userId);
}
