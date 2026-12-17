"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import "../admin.css";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Sign in failed.");
      } else {
        router.push("/admin");
        router.refresh();
      }
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cms-login-wrap">
      <div className="cms-login-card">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            marginBottom: 22,
          }}
        >
          <span className="cms-brand-mark">A</span>
          <div>
            <p className="cms-eyebrow" style={{ margin: 0 }}>
              Ahmed Adil
            </p>
            <h1
              style={{
                margin: "3px 0 0",
                font: "500 24px/1.1 Georgia, serif",
              }}
            >
              Studio CMS
            </h1>
          </div>
        </div>

        <p
          style={{
            color: "rgba(247,243,236,.62)",
            fontSize: 13,
            lineHeight: 1.6,
            margin: "0 0 22px",
          }}
        >
          Sign in to manage your live hero actions, local weather atmosphere,
          projects, and studio enquiries.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="cms-field">
            <label htmlFor="email">Admin Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter studio email"
              required
              autoComplete="email"
            />
          </div>

          <div className="cms-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter studio password"
              required
              autoComplete="current-password"
            />
          </div>

          {error && (
            <p style={{ color: "#fca5a5", fontSize: 12, margin: "0 0 14px" }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            className="cms-btn cms-btn-gold"
            style={{ width: "100%", padding: "13px 18px" }}
            disabled={loading}
          >
            {loading ? "Signing in..." : "Enter Studio CMS →"}
          </button>
        </form>

        <div
          style={{
            marginTop: 20,
            paddingTop: 16,
            borderTop: "1px solid rgba(255,255,255,.08)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 11,
            color: "rgba(247,243,236,.48)",
          }}
        >
          <span>Authorized access only</span>
          <Link
            href="/"
            style={{ color: "#ffda8a", textDecoration: "none" }}
          >
            ← Back to Website
          </Link>
        </div>
      </div>
    </div>
  );
}
