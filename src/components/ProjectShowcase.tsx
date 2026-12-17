"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, Github, X } from "lucide-react";
import type { Project } from "@/lib/types";

interface Props {
  projects: Project[];
  eyebrow?: string;
  heading?: string;
  intro?: string;
}

export default function ProjectShowcase({
  projects,
  eyebrow = "Selected work · 2024 — 2026",
  heading = "Ideas brought to life.",
  intro = "A collection of businesses, creative projects and digital experiences shaped by curiosity, experimentation and a passion for making things happen.",
}: Props) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [flippedIndex, setFlippedIndex] = useState<number | null>(null);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [mounted, setMounted] = useState(false);
  const flipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const count = projects.length;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!selectedProject) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedProject]);

  const setActive = (index: number, shouldFlip = false) => {
    if (count === 0) return;
    if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
    setFlippedIndex(null);
    const wrapped = (index + count) % count;
    setActiveIndex(wrapped);

    if (shouldFlip) {
      flipTimerRef.current = setTimeout(() => {
        setFlippedIndex(wrapped);
      }, 420);
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (selectedProject) {
        if (event.key === "Escape") setSelectedProject(null);
        return;
      }
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA" ||
        document.activeElement?.tagName === "SELECT"
      ) {
        return;
      }
      if (event.key === "ArrowLeft") setActive(activeIndex - 1);
      if (event.key === "ArrowRight") setActive(activeIndex + 1);
      if (event.key === "Escape") setFlippedIndex(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, count, selectedProject]);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
    };
  }, []);

  if (count === 0) {
    return (
      <section className="showcase" id="work" aria-label="Selected projects">
        <p className="showcase-eyebrow">{eyebrow}</p>
        <h2 className="showcase-title">{heading}</h2>
        <p className="showcase-intro">
          Add projects in the Studio CMS to display them here.
        </p>
      </section>
    );
  }

  const detailModal = selectedProject ? (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={selectedProject.title}
      onClick={() => setSelectedProject(null)}
    >
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="modal-close"
          aria-label="Close project overview"
          onClick={() => setSelectedProject(null)}
        >
          <X size={18} />
        </button>
        <img
          className="modal-hero-img"
          src={selectedProject.image_url}
          alt={selectedProject.title}
        />
        <div className="modal-body">
          <p className="back-kicker" style={{ margin: "0 0 10px" }}>
            {selectedProject.category}
          </p>
          <h3
            style={{
              font: '500 clamp(30px, 4vw, 44px)/1.05 Georgia, serif',
              margin: "0 0 12px",
            }}
          >
            {selectedProject.title}
          </h3>
          <p
            style={{
              color: "rgba(247,241,231,.82)",
              fontSize: 16,
              lineHeight: 1.7,
              margin: 0,
            }}
          >
            {selectedProject.caption}
          </p>

          <div className="modal-meta">
            {selectedProject.client && (
              <div>
                <small>Client</small>
                <span>{selectedProject.client}</span>
              </div>
            )}
            {selectedProject.role && (
              <div>
                <small>Role</small>
                <span>{selectedProject.role}</span>
              </div>
            )}
            <div>
              <small>Year</small>
              <span>{selectedProject.year}</span>
            </div>
          </div>

          <div
            style={{
              color: "rgba(247,241,231,.78)",
              fontSize: 15,
              lineHeight: 1.82,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <p style={{ margin: 0 }}>{selectedProject.description}</p>
            {selectedProject.case_study
              .split(/\n\n+/)
              .filter(Boolean)
              .map((para, idx) => (
                <p key={idx} style={{ margin: 0 }}>
                  {para}
                </p>
              ))}
          </div>

          {selectedProject.tags.length > 0 && (
            <div className="tags" style={{ marginTop: 22, maxHeight: "none" }}>
              {selectedProject.tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
          )}

          {(selectedProject.live_url || selectedProject.repo_url) && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 12,
                marginTop: 28,
              }}
            >
              {selectedProject.live_url && (
                <a
                  href={selectedProject.live_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button button-primary"
                  style={{ minHeight: 46 }}
                >
                  Visit Live Project <ExternalLink size={14} />
                </a>
              )}
              {selectedProject.repo_url && (
                <a
                  href={selectedProject.repo_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button button-secondary"
                  style={{ minHeight: 46 }}
                >
                  Source Code <Github size={14} />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <section className="showcase" id="work" aria-label="Selected projects">
      <p className="showcase-eyebrow">{eyebrow}</p>
      <h2 className="showcase-title">{heading}</h2>
      <p className="showcase-intro">{intro}</p>

      <div className="stage-wrap">
        <div className="floor" />
        <div className="stage">
          {projects.map((project, index) => {
            let offset = index - activeIndex;
            const half = Math.floor(count / 2);
            if (offset > half) offset -= count;
            if (offset < -half) offset += count;

            const distance = Math.abs(offset);
            const scale = Math.max(0.68, 1 - distance * 0.13);
            const opacity = distance > 2 ? 0 : 1 - distance * 0.13;
            const brightness = distance === 0 ? 1 : 0.68;
            const z = 20 - distance;
            const isActive = index === activeIndex;
            const isFlipped = isActive && flippedIndex === index;

            return (
              <div
                key={project.id}
                role="button"
                tabIndex={distance > 2 ? -1 : 0}
                aria-label={`Open project: ${project.title}`}
                className={`project-card ${isActive ? "is-active" : ""} ${
                  isFlipped ? "is-flipped" : ""
                }`}
                style={
                  {
                    "--offset": offset,
                    "--depth": distance,
                    "--scale": scale,
                    "--opacity": opacity,
                    "--brightness": brightness,
                    "--z": z,
                    "--index": index,
                  } as React.CSSProperties
                }
                onClick={() => {
                  if (isActive && isFlipped) {
                    setFlippedIndex(null);
                  } else {
                    setActive(index, true);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (isActive && isFlipped) {
                      setSelectedProject(project);
                    } else {
                      setActive(index, true);
                    }
                  }
                }}
              >
                <span className="card-inner">
                  <span className="card-face card-front">
                    <img
                      src={project.image_url}
                      alt={project.title}
                      loading={index > 1 ? "lazy" : "eager"}
                    />
                    <span className="front-copy">
                      <small>{project.category}</small>
                      <strong>{project.title}</strong>
                      <span>{project.caption}</span>
                    </span>
                  </span>

                  <span className="card-face card-back">
                    <span className="card-back-main">
                      <span className="back-kicker">{project.category}</span>
                      <h3>{project.title}</h3>
                      <p>{project.description}</p>
                      <span className="tags">
                        {project.tags.map((tag) => (
                          <span key={tag}>{tag}</span>
                        ))}
                      </span>
                    </span>

                    <span className="card-back-footer">
                      <button
                        type="button"
                        className="view-link"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedProject(project);
                        }}
                      >
                        Project overview ↗
                      </button>
                    </span>
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="controls">
        <button
          type="button"
          className="nav-btn"
          aria-label="Previous project"
          onClick={() => setActive(activeIndex - 1)}
        >
          ←
        </button>
        <span className="counter">
          {String(activeIndex + 1).padStart(2, "0")} /{" "}
          {String(count).padStart(2, "0")}
        </span>
        <button
          type="button"
          className="nav-btn"
          aria-label="Next project"
          onClick={() => setActive(activeIndex + 1)}
        >
          →
        </button>
      </div>
      <p className="hint">Select a project to explore</p>

      {/* Case Study Detail Modal rendered via Portal directly on document.body */}
      {mounted && detailModal ? createPortal(detailModal, document.body) : null}
    </section>
  );
}
