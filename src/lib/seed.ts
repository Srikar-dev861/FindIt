import { getDb } from "./db";
import { buildBaselineSeedPayload } from "./seed-data";

export function ensureSeeded(forceReset = false) {
  const db = getDb();

  if (!forceReset) {
    const row = db.prepare("SELECT COUNT(*) as count FROM items").get() as { count: number };
    if (row.count > 0) return;
  }

  const { now, users, items, privateDetails, matches, logs } = buildBaselineSeedPayload();

  db.exec("BEGIN");
  try {
    if (forceReset) {
      db.exec(`
        DELETE FROM recoveries;
        DELETE FROM claims;
        DELETE FROM matches;
        DELETE FROM private_item_details;
        DELETE FROM agent_logs;
        DELETE FROM items;
        DELETE FROM users;
      `);
    }

    const insertUser = db.prepare(
      "INSERT OR IGNORE INTO users (id, name, email, role, created_at) VALUES (?, ?, ?, ?, ?)"
    );
    for (const u of users) {
      insertUser.run(u.id, u.name, u.email, u.role, now);
    }

    const insertItem = db.prepare(`
      INSERT INTO items (
        id, reporter_id, reporter_name, item_type, name, category, brand, color, secondary_color,
        description, identifying_features, location, event_date, event_time, image_url,
        status, ai_assisted, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of items) {
      insertItem.run(
        item.id,
        item.reporter_id,
        item.reporter_name,
        item.item_type,
        item.name,
        item.category,
        item.brand,
        item.color,
        item.secondary_color,
        item.description,
        item.identifying_features,
        item.location,
        item.event_date,
        item.event_time,
        item.image_url,
        item.status,
        item.ai_assisted ? 1 : 0,
        item.is_demo ? 1 : 0,
        item.created_at
      );
    }

    const insertPrivate = db.prepare(`
      INSERT INTO private_item_details (id, item_id, private_details, created_at)
      VALUES (?, ?, ?, ?)
    `);
    for (const priv of privateDetails) {
      insertPrivate.run(
        priv.id,
        priv.item_id,
        JSON.stringify(priv.private_details),
        priv.created_at
      );
    }

    const insertMatch = db.prepare(`
      INSERT INTO matches (id, lost_item_id, found_item_id, score, explanation, evidence, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const match of matches) {
      insertMatch.run(
        match.id,
        match.lost_item_id,
        match.found_item_id,
        match.score,
        match.explanation,
        JSON.stringify(match.evidence),
        match.status,
        match.created_at
      );
    }

    const insertLog = db.prepare(`
      INSERT INTO agent_logs (id, related_item_id, related_match_id, service, event_type, status, safe_output, is_demo, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const log of logs) {
      insertLog.run(
        log.id,
        log.related_item_id,
        log.related_match_id,
        log.service,
        log.event_type,
        log.status,
        log.safe_output,
        log.is_demo ? 1 : 0,
        log.created_at
      );
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
