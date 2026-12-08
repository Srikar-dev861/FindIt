import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";

const DATA_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "findit-data")
    : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "findit.db");

declare global {
  // eslint-disable-next-line no-var
  var __finditDb: DatabaseSync | undefined;
  // eslint-disable-next-line no-var
  var __finditInitialized: boolean | undefined;
}

function createSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      reporter_id TEXT NOT NULL,
      reporter_name TEXT NOT NULL DEFAULT 'Campus Student',
      item_type TEXT NOT NULL CHECK (item_type IN ('lost', 'found')),
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      brand TEXT,
      color TEXT,
      secondary_color TEXT,
      description TEXT NOT NULL,
      identifying_features TEXT,
      location TEXT NOT NULL,
      event_date TEXT NOT NULL,
      event_time TEXT,
      image_url TEXT,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'matched', 'claimed', 'recovered')),
      ai_assisted INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS private_item_details (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL UNIQUE,
      private_details TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      lost_item_id TEXT NOT NULL,
      found_item_id TEXT NOT NULL,
      score INTEGER NOT NULL,
      explanation TEXT NOT NULL,
      evidence TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verification_in_progress', 'needs_review', 'approved', 'rejected', 'recovered')),
      created_at TEXT NOT NULL,
      UNIQUE (lost_item_id, found_item_id),
      FOREIGN KEY (lost_item_id) REFERENCES items(id) ON DELETE CASCADE,
      FOREIGN KEY (found_item_id) REFERENCES items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS claims (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL,
      claimant_id TEXT NOT NULL,
      claimant_name TEXT NOT NULL DEFAULT 'Student Claimant',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'needs_review', 'approved', 'rejected')),
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 2,
      questions TEXT NOT NULL DEFAULT '[]',
      evaluations TEXT NOT NULL DEFAULT '[]',
      recommendation TEXT,
      decision_reason TEXT,
      review_required INTEGER NOT NULL DEFAULT 0,
      ai_used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
      FOREIGN KEY (claimant_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS agent_logs (
      id TEXT PRIMARY KEY,
      related_item_id TEXT,
      related_match_id TEXT,
      service TEXT NOT NULL,
      event_type TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('success', 'warning', 'error', 'info')),
      safe_output TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recoveries (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL UNIQUE,
      token_hash TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'completed')),
      created_at TEXT NOT NULL,
      completed_at TEXT,
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_items_type_status ON items(item_type, status, category);
    CREATE INDEX IF NOT EXISTS idx_items_created ON items(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_matches_score ON matches(score DESC);
    CREATE INDEX IF NOT EXISTS idx_matches_lost ON matches(lost_item_id);
    CREATE INDEX IF NOT EXISTS idx_matches_found ON matches(found_item_id);
    CREATE INDEX IF NOT EXISTS idx_claims_match ON claims(match_id);
    CREATE INDEX IF NOT EXISTS idx_logs_created ON agent_logs(created_at DESC);
  `);
}

export function getDb(): DatabaseSync {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!globalThis.__finditDb) {
    // Lazy load built-in SQLite so Firebase deployments never require node:sqlite at startup
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { DatabaseSync: SqliteDatabase } = require("node:sqlite") as typeof import("node:sqlite");
    globalThis.__finditDb = new SqliteDatabase(DB_PATH);
  }

  if (!globalThis.__finditInitialized) {
    createSchema(globalThis.__finditDb);
    globalThis.__finditInitialized = true;
  }

  return globalThis.__finditDb;
}
