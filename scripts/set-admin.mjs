#!/usr/bin/env node
/**
 * Interactive or env-driven CLI to create or update the Studio CMS admin account.
 *
 * Usage:
 *   npm run admin:setup
 *   CMS_ADMIN_EMAIL=you@domain.com CMS_ADMIN_PASSWORD='StrongPassword!' npm run admin:setup
 */
import crypto from "crypto";
import fs from "fs";
import path from "path";
import readline from "readline";
import Database from "better-sqlite3";

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function ask(rl, prompt) {
  return new Promise((resolve) => rl.question(prompt, resolve));
}

async function main() {
  const dataDir = path.join(process.cwd(), "data");
  const dbPath = path.join(dataDir, "portfolio.db");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL DEFAULT 'Ahmed Adil',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  let email = (process.env.CMS_ADMIN_EMAIL || "").trim().toLowerCase();
  let password = process.env.CMS_ADMIN_PASSWORD || "";

  if (!email || !password) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    if (!email) {
      email = (await ask(rl, "Admin email: ")).trim().toLowerCase();
    }
    if (!password) {
      password = (await ask(rl, "New strong password (min 8 chars): ")).trim();
    }
    rl.close();
  }

  if (!email || !email.includes("@")) {
    console.error("Error: Please enter a valid email address.");
    process.exit(1);
  }
  if (password.length < 8) {
    console.error("Error: Password must be at least 8 characters.");
    process.exit(1);
  }

  const hash = hashPassword(password);
  const existing = db
    .prepare("SELECT id, email FROM admin_users ORDER BY id ASC LIMIT 1")
    .get();

  if (existing) {
    db.prepare(
      "UPDATE admin_users SET email = ?, password_hash = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(email, hash, existing.id);
    console.log(`Updated Studio CMS admin account -> ${email}`);
  } else {
    db.prepare(
      "INSERT INTO admin_users (email, password_hash, name) VALUES (?, ?, 'Ahmed Adil')"
    ).run(email, hash);
    console.log(`Created Studio CMS admin account -> ${email}`);
  }
}

main().catch((err) => {
  console.error("Failed to configure admin account:", err);
  process.exit(1);
});
