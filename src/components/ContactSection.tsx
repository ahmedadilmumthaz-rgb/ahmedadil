"use client";

import { useState } from "react";
import SocialIconSvg from "./SocialIconSvg";
import type { SiteSettings } from "@/lib/types";

interface Props {
  settings: SiteSettings;
}

function renderEditorialHeading(heading: string) {
  const words = heading.trim().split(/\s+/);
  if (words.length <= 2) return heading;
  const lastWord = words.pop();
  const splitIdx = Math.ceil(words.length / 2);
  const firstLine = words.slice(0, splitIdx).join(" ");
  const secondLine = words.slice(splitIdx).join(" ");
  return (
    <>
      {firstLine}
      <br />
      {secondLine} <em>{lastWord}</em>
    </>
  );
}

const CUSTOM_BUDGET_SENTINEL = "__custom__";

export default function ContactSection({ settings }: Props) {
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [budgetChoice, setBudgetChoice] = useState("");
  const [customBudget, setCustomBudget] = useState("");

  const serviceTypes = (settings.enquiry_service_types || [])
    .map((s) => s.trim())
    .filter(Boolean);
  const resolvedServices =
    serviceTypes.length > 0 ? serviceTypes : ["General Enquiry"];

  const budgetMode = settings.enquiry_budget_mode || "options";
  const budgetOptions = (settings.enquiry_budget_options || [])
    .map((b) => b.trim())
    .filter(Boolean);
  const budgetPlaceholder =
    settings.enquiry_budget_placeholder?.trim() || "e.g. MVR 10,000 or $1,000";

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    let resolvedBudget = "";
    if (budgetMode === "input") {
      resolvedBudget = String(formData.get("budget") || "").trim();
    } else if (budgetMode === "both") {
      resolvedBudget =
        budgetChoice === CUSTOM_BUDGET_SENTINEL
          ? customBudget.trim()
          : budgetChoice.trim();
    } else if (budgetMode === "options") {
      resolvedBudget = String(formData.get("budget") || "").trim();
    }

    const payload = {
      name: String(formData.get("name") || ""),
      email: String(formData.get("email") || ""),
      project_type: String(formData.get("project") || ""),
      budget: resolvedBudget,
      message: String(formData.get("message") || ""),
    };

    setSubmitting(true);
    setStatusMessage("");
    setIsError(false);

    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setIsError(true);
        setStatusMessage(
          json.error || "Something went wrong. Please try again."
        );
      } else {
        setIsError(false);
        setStatusMessage(
          json.message ||
            "Thank you — your enquiry has been delivered to my studio inbox."
        );
        form.reset();
        setBudgetChoice("");
        setCustomBudget("");
      }
    } catch {
      setIsError(true);
      setStatusMessage("Network error. Please try again or email directly.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="contact-section" id="contact">
      <div className="contact-shell">
        <header className="contact-heading">
          <p className="contact-eyebrow">{settings.contact_eyebrow}</p>
          <h2>{renderEditorialHeading(settings.contact_heading)}</h2>
          {settings.contact_intro
            .split(/\n\n+/)
            .map((p) => p.trim())
            .filter(Boolean)
            .map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
        </header>

        <div className="contact-grid">
          <aside className="contact-aside">
            <p className="aside-intro">{settings.contact_aside_intro}</p>

            <div className="contact-detail">
              <span className="detail-icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  width="17"
                  height="17"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m4 7 8 6 8-6" />
                </svg>
              </span>
              <div className="detail-copy">
                <small>Email</small>
                <a href={`mailto:${settings.contact_email}`}>
                  {settings.contact_email}
                </a>
              </div>
            </div>

            <div className="contact-detail">
              <span className="detail-icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  width="17"
                  height="17"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                  <circle cx="12" cy="10" r="2.5" />
                </svg>
              </span>
              <div className="detail-copy">
                <small>Based in</small>
                <span>{settings.contact_location}</span>
              </div>
            </div>

            <div className="contact-detail">
              <span className="detail-icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  width="17"
                  height="17"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              </span>
              <div className="detail-copy">
                <small>Typical response</small>
                <span>{settings.contact_response_time}</span>
              </div>
            </div>

            <div className="social-area">
              <small>Find me elsewhere</small>
              <nav className="social-links" aria-label="Social media">
                {(settings.social_links || [])
                  .filter(
                    (item) =>
                      item.enabled &&
                      item.url.trim() &&
                      (item.placement === "both" ||
                        item.placement === "contact")
                  )
                  .map((item) => {
                    const isMail = item.url.trim().startsWith("mailto:");
                    return (
                      <a
                        key={item.id}
                        className="social-link"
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
            </div>
          </aside>

          <div className="form-card">
            <div className="form-top">
              <div>
                <h3>{settings.contact_form_heading || "Let's talk details."}</h3>
                <p>
                  {settings.contact_form_subtitle ||
                    "Tell me a little about your project or what you need help with."}
                </p>
              </div>
              <span
                className={`availability ${
                  settings.availability_open ? "" : "is-closed"
                }`}
              >
                {settings.availability_text}
              </span>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="field">
                  <label htmlFor="name">YOUR NAME</label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    placeholder="What should I call you?"
                    autoComplete="name"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="email">EMAIL ADDRESS</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <div
                className="form-row"
                style={
                  budgetMode === "hidden"
                    ? { gridTemplateColumns: "1fr" }
                    : undefined
                }
              >
                <div className="field">
                  <label htmlFor="project">WHAT&apos;S THIS ABOUT?</label>
                  <select id="project" name="project" defaultValue="" required>
                    <option value="" disabled>
                      Select a service
                    </option>
                    {resolvedServices.map((service) => (
                      <option key={service} value={service}>
                        {service}
                      </option>
                    ))}
                  </select>
                </div>

                {budgetMode !== "hidden" && (
                  <div className="field">
                    <label htmlFor="budget">ESTIMATED BUDGET</label>
                    {budgetMode === "input" ? (
                      <input
                        id="budget"
                        name="budget"
                        type="text"
                        placeholder={budgetPlaceholder}
                      />
                    ) : budgetMode === "both" ? (
                      <>
                        <select
                          id="budget"
                          name="budget"
                          value={budgetChoice}
                          onChange={(e) => setBudgetChoice(e.target.value)}
                        >
                          <option value="" disabled>
                            Select a range
                          </option>
                          {budgetOptions.map((range) => (
                            <option key={range} value={range}>
                              {range}
                            </option>
                          ))}
                          <option value={CUSTOM_BUDGET_SENTINEL}>
                            Custom amount…
                          </option>
                        </select>
                        {budgetChoice === CUSTOM_BUDGET_SENTINEL && (
                          <input
                            type="text"
                            aria-label="Custom estimated budget"
                            value={customBudget}
                            onChange={(e) => setCustomBudget(e.target.value)}
                            placeholder={budgetPlaceholder}
                            style={{ marginTop: 10 }}
                          />
                        )}
                      </>
                    ) : (
                      <select id="budget" name="budget" defaultValue="">
                        <option value="" disabled>
                          Select a range
                        </option>
                        {budgetOptions.map((range) => (
                          <option key={range} value={range}>
                            {range}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}
              </div>

              <div className="field">
                <label htmlFor="message">TELL ME A LITTLE ABOUT IT</label>
                <textarea
                  id="message"
                  name="message"
                  placeholder="A few details about your idea, goals, timeline..."
                  required
                />
              </div>

              <div className="submit-row">
                <span className="submit-note">
                  Your details are only used to respond to your enquiry.
                </span>
                <button
                  className="submit-btn"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting ? "Sending..." : "Send enquiry"}
                  <span>↗</span>
                </button>
              </div>

              {statusMessage && (
                <p
                  className={`form-status ${isError ? "is-error" : ""}`}
                  role="status"
                  aria-live="polite"
                >
                  {statusMessage}
                </p>
              )}
            </form>
          </div>
        </div>

        <footer className="footer-line">
          <div className="footer-left">
            <span>
              © {new Date().getFullYear()} {settings.footer_name}
            </span>
            {settings.footer_tagline && (
              <span className="footer-tagline">{settings.footer_tagline}</span>
            )}
          </div>
          <div className="footer-right">
            <span>{settings.footer_note}</span>
          </div>
        </footer>
      </div>
    </section>
  );
}
