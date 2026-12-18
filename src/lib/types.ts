export type TimeOfDay = "dawn" | "day" | "sunset" | "night";
export type ManualTimeOfDay = "auto" | TimeOfDay;
export type WeatherCondition = "clear" | "cloudy" | "rain" | "storm";
export type WeatherMode = "auto" | "manual";

export interface HeroAction {
  id: number;
  slug: string;
  name: string;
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
  icon: string;
  sort_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface HeroState {
  active_action_id: number;
  fallback_action_id: number | null;
  action_expires_at: string;
  custom_caption: string;
  weather_mode: WeatherMode;
  manual_time_of_day: ManualTimeOfDay;
  manual_weather: WeatherCondition;
  weather_expires_at: string;
  location_name: string;
  latitude: number;
  longitude: number;
  allow_visitor_preview: number;
  webhook_token: string;
  enquiry_webhook_url: string;
  updated_at: string;
}

export interface Project {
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
  tags: string[];
  image_url: string;
  live_url: string;
  repo_url: string;
  sort_order: number;
  published: number;
  created_at: string;
  updated_at: string;
}

export type GalleryAspect = "landscape" | "wide" | "square" | "portrait";

export interface GalleryItem {
  id: number;
  title: string;
  caption: string;
  category: string;
  image_url: string;
  aspect: GalleryAspect;
  featured: number;
  sort_order: number;
  published: number;
  created_at: string;
  updated_at: string;
}

export type SocialIconKey =
  | "github"
  | "linkedin"
  | "behance"
  | "instagram"
  | "x"
  | "facebook"
  | "youtube"
  | "tiktok"
  | "whatsapp"
  | "telegram"
  | "dribbble"
  | "threads"
  | "email"
  | "globe";

export interface SocialLink {
  id: string;
  label: string;
  url: string;
  icon: SocialIconKey;
  enabled: boolean;
  placement: "both" | "hero" | "contact";
}

export type EnquiryBudgetMode = "options" | "input" | "both" | "hidden";

export interface SiteSettings {
  brand_name: string;
  brand_mark: string;
  brand_logo_url: string;
  hero_eyebrow: string;
  hero_first_name: string;
  hero_last_name: string;
  hero_roles: string[];
  hero_intro: string;
  hero_primary_cta: string;
  hero_secondary_cta: string;
  work_eyebrow: string;
  work_heading: string;
  work_intro: string;
  about_eyebrow: string;
  about_heading: string;
  about_bio: string;
  about_capabilities_eyebrow: string;
  about_principles: { title: string; detail: string }[];
  about_capabilities: { title: string; items: string[] }[];
  contact_eyebrow: string;
  contact_heading: string;
  contact_intro: string;
  contact_aside_intro: string;
  contact_form_heading: string;
  contact_form_subtitle: string;
  contact_email: string;
  contact_location: string;
  contact_response_time: string;
  availability_text: string;
  availability_open: number;
  enquiry_service_types: string[];
  enquiry_budget_mode: EnquiryBudgetMode;
  enquiry_budget_options: string[];
  enquiry_budget_placeholder: string;
  social_github: string;
  social_linkedin: string;
  social_behance: string;
  social_instagram: string;
  social_links: SocialLink[];
  footer_name: string;
  footer_tagline: string;
  footer_note: string;
}

export interface Enquiry {
  id: number;
  name: string;
  email: string;
  project_type: string;
  budget: string;
  message: string;
  status: "new" | "read" | "replied" | "archived";
  created_at: string;
}

export interface WeatherSnapshot {
  source: "live" | "manual" | "fallback";
  location: string;
  latitude: number;
  longitude: number;
  timezone: string;
  temperatureC: number;
  feelsLikeC: number;
  humidity: number;
  precipitationMm: number;
  weatherCode: number;
  condition: WeatherCondition;
  conditionLabel: string;
  timeOfDay: TimeOfDay;
  timeLabel: string;
  localTime: string;
  cloudCover: number;
  windKmh: number;
  sunrise: string;
  sunset: string;
  fetchedAt: string;
}

export interface PortfolioPayload {
  settings: SiteSettings;
  heroState: HeroState;
  actions: HeroAction[];
  activeAction: HeroAction;
  projects: Project[];
  gallery: GalleryItem[];
  weather: WeatherSnapshot;
}
