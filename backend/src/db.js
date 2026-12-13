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
