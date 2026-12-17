"use client";

import { useState } from "react";
import { Mail, Trash2 } from "lucide-react";
import type { Enquiry } from "@/lib/types";

interface Props {
  enquiries: Enquiry[];
  onEnquiriesChange: (next: Enquiry[]) => void;
  notify: (msg: string) => void;
}

const FILTERS: { value: "all" | Enquiry["status"]; label: string }[] = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
  { value: "read", label: "Read" },
  { value: "replied", label: "Replied" },
  { value: "archived", label: "Archived" },
];

export default function EnquiriesTab({
  enquiries,
  onEnquiriesChange,
  notify,
}: Props) {
  const [filter, setFilter] = useState<"all" | Enquiry["status"]>("all");

  const visible =
    filter === "all"
      ? enquiries
      : enquiries.filter((e) => e.status === filter);

  const setStatus = async (id: number, status: Enquiry["status"]) => {
    const res = await fetch(`/api/enquiries/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = (await res.json()) as { enquiry?: Enquiry };
    if (res.ok && json.enquiry) {
      onEnquiriesChange(
        enquiries.map((e) => (e.id === id ? json.enquiry! : e))
      );
      notify(`Marked as ${status}`);
    }
  };

  const remove = async (id: number) => {
    if (!confirm("Delete this enquiry?")) return;
    const res = await fetch(`/api/enquiries/${id}`, { method: "DELETE" });
    if (res.ok) {
      onEnquiriesChange(enquiries.filter((e) => e.id !== id));
      notify("Enquiry deleted");
    }
  };

  return (
    <div className="cms-panel">
      <div className="cms-panel-head">
        <div>
          <h2>Studio Enquiries Inbox</h2>
          <p>Messages submitted from your portfolio contact section.</p>
        </div>
        <div className="cms-pill-row">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className={`cms-chip ${filter === f.value ? "is-active" : ""}`}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p style={{ color: "rgba(247,243,236,.52)", fontSize: 13 }}>
          No enquiries in this view yet.
        </p>
      ) : (
        visible.map((item) => (
          <article
            key={item.id}
            className={`cms-enquiry-card ${item.status === "new" ? "is-new" : ""}`}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 12,
                flexWrap: "wrap",
                marginBottom: 10,
              }}
            >
              <div>
                <strong style={{ fontSize: 15 }}>{item.name}</strong>{" "}
                <span style={{ color: "rgba(247,243,236,.56)", fontSize: 12 }}>
                  ({item.email})
                </span>
                <div
                  style={{
                    fontSize: 11,
                    color: "#e9b85e",
                    marginTop: 4,
                  }}
                >
                  {item.project_type}
                  {item.budget ? ` · ${item.budget}` : ""} ·{" "}
                  <span style={{ color: "rgba(247,243,236,.45)" }}>
                    {item.created_at}
                  </span>
                </div>
              </div>

              <span className={`cms-status-tag status-${item.status}`}>
                {item.status}
              </span>
            </div>

            <p
              style={{
                margin: "0 0 14px",
                fontSize: 13,
                lineHeight: 1.7,
                color: "rgba(247,243,236,.82)",
                whiteSpace: "pre-wrap",
              }}
            >
              {item.message}
            </p>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <a
                className="cms-btn cms-btn-sm cms-btn-gold"
                href={`mailto:${item.email}?subject=${encodeURIComponent(
                  `Re: ${item.project_type} enquiry`
                )}`}
                onClick={() => {
                  if (item.status === "new") setStatus(item.id, "replied");
                }}
              >
                <Mail size={13} /> Reply via Email
              </a>
              {(["read", "replied", "archived"] as Enquiry["status"][]).map(
                (st) =>
                  item.status !== st && (
                    <button
                      key={st}
                      type="button"
                      className="cms-btn cms-btn-sm"
                      onClick={() => setStatus(item.id, st)}
                    >
                      Mark {st}
                    </button>
                  )
              )}
              <button
                type="button"
                className="cms-btn cms-btn-sm cms-btn-danger"
                aria-label={`Delete enquiry from ${item.name}`}
                onClick={() => remove(item.id)}
              >
                <Trash2 size={13} />
              </button>
            </div>
          </article>
        ))
      )}
    </div>
  );
}
