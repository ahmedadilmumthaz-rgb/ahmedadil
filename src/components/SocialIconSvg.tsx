import type { SocialIconKey } from "@/lib/types";

export const SOCIAL_ICON_OPTIONS: {
  key: SocialIconKey;
  label: string;
  placeholder: string;
}[] = [
  { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/username" },
  { key: "whatsapp", label: "WhatsApp", placeholder: "https://wa.me/9607000000" },
  { key: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/in/username" },
  { key: "github", label: "GitHub", placeholder: "https://github.com/username" },
  { key: "behance", label: "Behance", placeholder: "https://behance.net/username" },
  { key: "x", label: "X / Twitter", placeholder: "https://x.com/username" },
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/username" },
  { key: "telegram", label: "Telegram", placeholder: "https://t.me/username" },
  { key: "youtube", label: "YouTube", placeholder: "https://youtube.com/@handle" },
  { key: "tiktok", label: "TikTok", placeholder: "https://tiktok.com/@username" },
  { key: "dribbble", label: "Dribbble", placeholder: "https://dribbble.com/username" },
  { key: "threads", label: "Threads", placeholder: "https://threads.net/@username" },
  { key: "email", label: "Email", placeholder: "mailto:hello@ahmedadil.mv" },
  { key: "globe", label: "Website / Link", placeholder: "https://yourwebsite.com" },
];

export default function SocialIconSvg({ icon }: { icon: SocialIconKey }) {
  switch (icon) {
    case "github":
      return (
        <svg viewBox="0 0 24 24">
          <path d="M9 19c-4 1.2-4-2-5-2m10 4v-3.1a2.7 2.7 0 0 0-.8-2.1c2.7-.3 5.5-1.3 5.5-6A4.7 4.7 0 0 0 17.5 6.5 4.3 4.3 0 0 0 17.4 3S16.4 2.7 14 4.3a11.7 11.7 0 0 0-6 0C5.6 2.7 4.6 3 4.6 3a4.3 4.3 0 0 0-.1 3.5A4.7 4.7 0 0 0 3.2 10c0 4.7 2.8 5.7 5.5 6A2.7 2.7 0 0 0 8 18.1V21" />
        </svg>
      );
    case "linkedin":
      return (
        <svg viewBox="0 0 24 24">
          <path d="M5 9v10M5 5v.01M10 19v-6a4 4 0 0 1 8 0v6M10 9v10" />
        </svg>
      );
    case "behance":
      return (
        <svg viewBox="0 0 24 24">
          <path d="M3 6h8a3 3 0 0 1 0 6H3zM3 12h9a3 3 0 0 1 0 6H3zM15 8h6M14.5 15h7a3.5 3.5 0 0 0-7 0Zm7 1.5a3.5 3.5 0 0 1-6.5 1" />
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <path d="M17.5 6.5h.01" />
        </svg>
      );
    case "x":
      return (
        <svg viewBox="0 0 24 24">
          <path d="M4 4l16 16M20 4L4 20" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24">
          <path d="M15 3h-3a4 4 0 0 0-4 4v3H5v4h3v7h4v-7h3l1-4h-4V7a1 1 0 0 1 1-1h2V3z" />
        </svg>
      );
    case "youtube":
      return (
        <svg viewBox="0 0 24 24">
          <rect x="2.5" y="5.5" width="19" height="13" rx="3.5" />
          <path d="M10 9.5l5 2.5-5 2.5v-5z" />
        </svg>
      );
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24">
          <path d="M14 4v11.5a3.5 3.5 0 1 1-2.5-3.35M14 4c.8 2.4 2.8 4 5 4.2" />
        </svg>
      );
    case "whatsapp":
      return (
        <svg viewBox="0 0 24 24">
          <path d="M20.5 11.8a8.5 8.5 0 0 1-12.5 7.5L3.5 20.5l1.3-4.3a8.5 8.5 0 1 1 15.7-4.4Z" />
          <path d="M9.5 9.2c.2-.4.5-.4.8-.2l1.1 1c.2.2.2.5.1.8l-.4.7c.5.9 1.3 1.7 2.2 2.2l.7-.4c.3-.1.6-.1.8.1l1 1.1c.2.3.2.6-.2.8-.7.5-1.7.6-2.8.1-1.9-.9-3.6-2.6-4.5-4.5-.5-1.1-.4-2.1.2-2.7Z" />
        </svg>
      );
    case "telegram":
      return (
        <svg viewBox="0 0 24 24">
          <path d="M21 4L3 11.2l6.2 2.2L19 6.5l-7.2 8.2V19l3.1-2.8 3.6 2.6L21 4Z" />
        </svg>
      );
    case "dribbble":
      return (
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="9" />
          <path d="M8.6 3.7c3 4 5.4 8.2 6.8 16.5M3.3 10.7c5.4.1 10.6-.8 15-4.3M4.8 17.5c4.2-4.6 9.8-6 16-4.7" />
        </svg>
      );
    case "threads":
      return (
        <svg viewBox="0 0 24 24">
          <path d="M19 11.5c0-4.4-3-7.5-7-7.5-4.2 0-7.5 3.4-7.5 8s3.3 8 7.6 8c2.9 0 5.3-1.2 6.5-3.2" />
          <path d="M15.4 11.8c-.3-2.5-1.8-3.8-3.8-3.8-1.8 0-3.2 1-3.4 2.4M15.4 11.8c.1 2.2-.9 4.2-3.2 4.2-1.7 0-2.9-1-2.9-2.3 0-1.5 1.4-2.4 3.5-2.4 1.6 0 3.3.4 4.5 1.2 1.2.8 1.7 2 1.7 3.2" />
        </svg>
      );
    case "email":
      return (
        <svg viewBox="0 0 24 24">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m4 7 8 6 8-6" />
        </svg>
      );
    case "globe":
    default:
      return (
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" />
        </svg>
      );
  }
}
