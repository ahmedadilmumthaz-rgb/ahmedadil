"use client";

import { useState } from "react";
import { Edit3, Eye, EyeOff, Plus, Trash2, Upload } from "lucide-react";
import type { Project } from "@/lib/types";

interface Props {
  projects: Project[];
  onProjectsChange: (next: Project[]) => void;
  notify: (msg: string) => void;
}

const EMPTY_PROJECT = {
  id: 0,
  title: "",
  slug: "",
  category: "Digital experience · 2026",
  year: "2026",
  caption: "",
  description: "",
  case_study: "",
  client: "",
  role: "",
  tags: "",
  image_url: "",
  live_url: "",
  repo_url: "",
  sort_order: 1,
  published: true,
};

export default function ProjectsTab({
  projects,
  onProjectsChange,
  notify,
}: Props) {
  const [form, setForm] = useState<typeof EMPTY_PROJECT | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "projects");
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      let json: { url?: string; error?: string } = {};
      try {
        json = (await res.json()) as { url?: string; error?: string };
      } catch {
        // Non-JSON response
      }
      if (res.ok && json.url) {
        const uploadedUrl = json.url;
        setForm((prev) => (prev ? { ...prev, image_url: uploadedUrl } : prev));
        if (form && form.id > 0) {
          const patchRes = await fetch(`/api/admin/projects/${form.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ image_url: uploadedUrl }),
          });
          let patchJson: { project?: Project } = {};
          try {
            patchJson = (await patchRes.json()) as { project?: Project };
          } catch {
            // Non-JSON response
          }
          if (patchRes.ok && patchJson.project) {
            onProjectsChange(
              projects.map((p) =>
                p.id === patchJson.project!.id ? patchJson.project! : p
              )
            );
            notify("Cover image uploaded & saved to project");
          } else {
            notify("Cover image uploaded — click Save Project to apply");
          }
        } else {
          notify("Cover image uploaded");
        }
      } else {
        notify(
          res.status === 413
            ? json.error || "Image is too large for server limit (max 20MB)."
            : json.error || `Upload failed (HTTP ${res.status})`
        );
      }
    } catch {
      notify("Network error while uploading image.");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const isEdit = form.id > 0;
    const res = await fetch(
      isEdit ? `/api/admin/projects/${form.id}` : "/api/admin/projects",
      {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      }
    );
    const json = (await res.json()) as { project?: Project; error?: string };
    if (!res.ok || !json.project) {
      notify(json.error || "Could not save project");
      return;
    }

    if (isEdit) {
      onProjectsChange(
        projects.map((p) => (p.id === json.project!.id ? json.project! : p))
      );
      notify("Project updated");
    } else {
      onProjectsChange([...projects, json.project]);
      notify("Project created");
    }
    setForm(null);
  };

  const togglePublished = async (project: Project) => {
    const res = await fetch(`/api/admin/projects/${project.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: project.published ? 0 : 1 }),
    });
    const json = (await res.json()) as { project?: Project };
    if (res.ok && json.project) {
      onProjectsChange(
        projects.map((p) => (p.id === json.project!.id ? json.project! : p))
      );
      notify(json.project.published ? "Project published" : "Moved to draft");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this project permanently?")) return;
    const res = await fetch(`/api/admin/projects/${id}`, { method: "DELETE" });
    if (res.ok) {
      onProjectsChange(projects.filter((p) => p.id !== id));
      notify("Project deleted");
    }
  };

  return (
    <div>
      {form && (
        <div className="cms-panel" style={{ borderColor: "rgba(240,183,68,.5)" }}>
          <div className="cms-panel-head">
            <div>
              <h2>
                {form.id > 0 ? `Edit Project: ${form.title}` : "Add New Project"}
              </h2>
              <p>
                Appears in the 3D Floating Project Showcase with flip details and
                case study modal.
              </p>
            </div>
            <button
              type="button"
              className="cms-btn cms-btn-sm"
              onClick={() => setForm(null)}
            >
              Cancel
            </button>
          </div>

          <form onSubmit={handleSave}>
            <div className="cms-grid-2">
              <div className="cms-field">
                <label>Project Title</label>
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />
              </div>
              <div className="cms-field">
                <label>Category Label</label>
                <input
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                  placeholder="Brand identity · 2026"
                  required
                />
              </div>
            </div>

            <div className="cms-grid-2">
              <div className="cms-field">
                <label>Short Card Caption</label>
                <input
                  value={form.caption}
                  onChange={(e) =>
                    setForm({ ...form, caption: e.target.value })
                  }
                  placeholder="One-line front card caption"
                  required
                />
              </div>
              <div className="cms-field">
                <label>Tags (comma separated)</label>
                <input
                  value={form.tags}
                  onChange={(e) => setForm({ ...form, tags: e.target.value })}
                  placeholder="UI / UX, Next.js, Branding"
                />
              </div>
            </div>

            <div className="cms-grid-2">
              <div className="cms-field">
                <label>Client</label>
                <input
                  value={form.client}
                  onChange={(e) => setForm({ ...form, client: e.target.value })}
                />
              </div>
              <div className="cms-field">
                <label>Your Role & Year</label>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    placeholder="Design & Engineering"
                  />
                  <input
                    style={{ width: 90 }}
                    value={form.year}
                    onChange={(e) => setForm({ ...form, year: e.target.value })}
                    placeholder="2026"
                  />
                </div>
              </div>
            </div>

            <div className="cms-field">
              <label>Cover Image URL or Upload</label>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <input
                  style={{ flex: 1, minWidth: 240 }}
                  value={form.image_url}
                  onChange={(e) =>
                    setForm({ ...form, image_url: e.target.value })
                  }
                  placeholder="https://... or upload image"
                  required
                />
                <label className="cms-btn" style={{ margin: 0 }}>
                  <Upload size={14} />
                  {uploading ? "Uploading..." : "Upload Cover"}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) handleUpload(f);
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="cms-field">
              <label>Card Back Description</label>
              <textarea
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                required
              />
            </div>

            <div className="cms-field">
              <label>Extended Case Study (Optional — separate paragraphs with blank lines)</label>
              <textarea
                style={{ minHeight: 120 }}
                value={form.case_study}
                onChange={(e) =>
                  setForm({ ...form, case_study: e.target.value })
                }
              />
            </div>

            <div className="cms-grid-2">
              <div className="cms-field">
                <label>Live URL (Optional)</label>
                <input
                  value={form.live_url}
                  onChange={(e) =>
                    setForm({ ...form, live_url: e.target.value })
                  }
                  placeholder="https://..."
                />
              </div>
              <div className="cms-field">
                <label>Repository URL & Display Order</label>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    value={form.repo_url}
                    onChange={(e) =>
                      setForm({ ...form, repo_url: e.target.value })
                    }
                    placeholder="https://github.com/..."
                  />
                  <input
                    type="number"
                    style={{ width: 84 }}
                    value={form.sort_order}
                    onChange={(e) =>
                      setForm({ ...form, sort_order: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
            </div>

            <button type="submit" className="cms-btn cms-btn-gold">
              {form.id > 0 ? "Save Project" : "Publish Project"}
            </button>
          </form>
        </div>
      )}

      <div className="cms-panel">
        <div className="cms-panel-head">
          <div>
            <h2>Selected Work ({projects.length})</h2>
            <p>
              Manage the 3D floating project cards and their full overview modals.
            </p>
          </div>
          <button
            type="button"
            className="cms-btn cms-btn-gold"
            onClick={() =>
              setForm({ ...EMPTY_PROJECT, sort_order: projects.length + 1 })
            }
          >
            <Plus size={15} /> Add Project
          </button>
        </div>

        <div className="cms-project-list">
          {projects.map((project) => (
            <article key={project.id} className="cms-project-item">
              <img src={project.image_url} alt={project.title} />
              <div className="cms-project-item-body">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <small
                    style={{
                      color: "#e9b85e",
                      fontSize: 10,
                      letterSpacing: ".16em",
                      textTransform: "uppercase",
                    }}
                  >
                    {project.category}
                  </small>
                  <span className="cms-status-tag">
                    {project.published ? "Published" : "Draft"}
                  </span>
                </div>
                <h3 style={{ margin: 0, font: "500 20px/1.15 Georgia, serif" }}>
                  {project.title}
                </h3>
                <p
                  style={{
                    margin: 0,
                    fontSize: 12,
                    color: "rgba(247,243,236,.62)",
                    lineHeight: 1.5,
                  }}
                >
                  {project.caption}
                </p>
                <div
                  style={{
                    display: "flex",
                    gap: 7,
                    marginTop: "auto",
                    paddingTop: 10,
                  }}
                >
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm"
                    style={{ flex: 1 }}
                    onClick={() =>
                      setForm({
                        id: project.id,
                        title: project.title,
                        slug: project.slug,
                        category: project.category,
                        year: project.year,
                        caption: project.caption,
                        description: project.description,
                        case_study: project.case_study,
                        client: project.client,
                        role: project.role,
                        tags: project.tags.join(", "),
                        image_url: project.image_url,
                        live_url: project.live_url,
                        repo_url: project.repo_url,
                        sort_order: project.sort_order,
                        published: Boolean(project.published),
                      })
                    }
                  >
                    <Edit3 size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm"
                    onClick={() => togglePublished(project)}
                    title={project.published ? "Unpublish" : "Publish"}
                  >
                    {project.published ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm cms-btn-danger"
                    onClick={() => handleDelete(project.id)}
                    title="Delete project"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
