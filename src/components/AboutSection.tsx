import type { SiteSettings } from "@/lib/types";

interface Props {
  settings: SiteSettings;
}

export default function AboutSection({ settings }: Props) {
  const bioParagraphs = settings.about_bio
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <section className="about-section" id="about" aria-label="About Ahmed Adil">
      <div className="about-shell">
        <div className="about-top-grid">
          <div>
            <p className="about-eyebrow">{settings.about_eyebrow}</p>
            <h2 className="about-heading">{settings.about_heading}</h2>
            <div className="about-bio">
              {bioParagraphs.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
          </div>

          <div className="principles-grid">
            {settings.about_principles.map((item, idx) => (
              <article key={item.title + idx} className="principle-card">
                <span className="principle-num">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <h3>{item.title}</h3>
                <p>{item.detail}</p>
              </article>
            ))}
          </div>
        </div>

        <div className="capabilities-wrap">
          <p className="about-eyebrow" style={{ marginBottom: 26 }}>
            {settings.about_capabilities_eyebrow || "What I bring to the table"}
          </p>
          <div className="capabilities-grid">
            {settings.about_capabilities.map((cap, idx) => (
              <div key={cap.title + idx} className="capability-col">
                <h4>{cap.title}</h4>
                <ul>
                  {cap.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
