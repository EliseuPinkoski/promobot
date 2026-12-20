import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, '..', 'promobot.db');

export const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    store TEXT NOT NULL,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    image_url TEXT,
    category TEXT,
    niche TEXT,
    last_price REAL,
    old_price REAL,
    tracked INTEGER DEFAULT 0,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS price_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id TEXT NOT NULL,
    price REAL NOT NULL,
    recorded_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS short_links (
    slug TEXT PRIMARY KEY,
    product_id TEXT,
    target_url TEXT NOT NULL,
    clicks INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS post_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id TEXT NOT NULL,
    message TEXT NOT NULL,
    image_url TEXT,
    channels TEXT NOT NULL,
    run_at TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    error_msg TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    level TEXT DEFAULT 'info',
    message TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS deal_cooldown (
    product_id TEXT PRIMARY KEY,
    shown_at TEXT NOT NULL
  );
`);

export function addLog(message, level = 'info') {
  db.prepare('INSERT INTO logs (level, message) VALUES (?, ?)').run(level, message);
}

export function recordPrice(productId, price) {
  db.prepare('INSERT INTO price_history (product_id, price) VALUES (?, ?)').run(productId, price);
}

export function getPriceStats(productId) {
  const rows = db
    .prepare('SELECT price, recorded_at FROM price_history WHERE product_id = ? ORDER BY id DESC LIMIT 30')
    .all(productId);
  if (!rows.length) return null;
  const prices = rows.map((r) => r.price);
  return {
    min30: Math.min(...prices),
    avg30: prices.reduce((a, b) => a + b, 0) / prices.length,
    history: prices.reverse(),
  };
}

export function getRecentCooldownIds(days = 3) {
  const safeDays = Math.max(1, Number(days) || 3);
  const modifier = `-${safeDays} days`;
  const cooldownRows = db
    .prepare("SELECT product_id FROM deal_cooldown WHERE shown_at >= datetime('now', ?)")
    .all(modifier);
  const queueRows = db
    .prepare("SELECT product_id FROM post_queue WHERE created_at >= datetime('now', ?)")
    .all(modifier);

  const ids = new Set();
  for (const r of cooldownRows) ids.add(r.product_id);
  for (const r of queueRows) ids.add(r.product_id);
  return ids;
}

export function markDealsShown(productIds = []) {
  const stmt = db.prepare(`
    INSERT INTO deal_cooldown (product_id, shown_at)
    VALUES (?, datetime('now'))
    ON CONFLICT(product_id) DO UPDATE SET shown_at = datetime('now')
  `);
  for (const id of productIds) {
    if (id) stmt.run(id);
  }
}

export function clearCooldown() {
  db.prepare('DELETE FROM deal_cooldown').run();
}
