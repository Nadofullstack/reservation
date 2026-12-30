import { DatabaseSync } from 'node:sqlite'
import { PRESETS } from '../domain/theme-presets.ts'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  duration_min INTEGER NOT NULL,
  price INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
) STRICT;

CREATE TABLE IF NOT EXISTS service_options (
  id INTEGER PRIMARY KEY,
  service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  extra_price INTEGER NOT NULL,
  extra_min INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY,
  service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('image', 'video')),
  filename TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS opening_hours (
  weekday INTEGER PRIMARY KEY CHECK (weekday BETWEEN 0 AND 6),
  is_open INTEGER NOT NULL,
  open_min INTEGER NOT NULL,
  close_min INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS closures (
  id INTEGER PRIMARY KEY,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  reason TEXT NOT NULL
) STRICT;

-- start_min / end_min : minutes « heure du salon » (voir time.ts).
-- Les prix et durées ne servent plus : les colonnes restent pour garder les anciennes valeurs.
-- Le nom est copié pour que l'historique ne change pas
-- quand l'admin modifie une coiffure.
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  service_id INTEGER REFERENCES services(id) ON DELETE SET NULL,
  service_name TEXT NOT NULL,
  options TEXT NOT NULL,
  price INTEGER NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  message TEXT NOT NULL,
  start_min INTEGER NOT NULL,
  end_min INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN
    ('pending','confirmed','refused','cancelled','expired','done','no_show')),
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  reminded INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE INDEX IF NOT EXISTS bookings_by_time ON bookings (status, start_min, end_min);

CREATE TABLE IF NOT EXISTS themes (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  occasion TEXT,
  look TEXT NOT NULL,
  is_default INTEGER NOT NULL,
  logo TEXT,
  banner TEXT,
  start_date TEXT,
  end_date TEXT
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS one_default_theme ON themes (is_default) WHERE is_default = 1;

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  json TEXT NOT NULL
) STRICT;
`

export function openDb(file: string): DatabaseSync {
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;')
  db.exec(SCHEMA)
  // Bases créées avant l'ajout des rappels.
  if (!db.prepare(`SELECT 1 FROM pragma_table_info('bookings') WHERE name = 'reminded'`).get()) {
    db.exec('ALTER TABLE bookings ADD COLUMN reminded INTEGER NOT NULL DEFAULT 0')
  }
  // Horaires de départ : mardi à samedi, 8 h – 19 h (0 = dimanche).
  const hours = db.prepare('INSERT OR IGNORE INTO opening_hours VALUES (?, ?, 480, 1140)')
  for (let day = 0; day < 7; day++) hours.run(day, day >= 2 ? 1 : 0)
  if (!db.prepare('SELECT 1 FROM themes').get()) {
    const theme = db.prepare('INSERT INTO themes (name, occasion, look, is_default) VALUES (?, ?, ?, ?)')
    transaction(db, () => PRESETS.forEach((p) => {
      theme.run(p.name, p.occasion, JSON.stringify(p.look), p.occasion ? 0 : 1)
    }))
  }
  return db
}

/** Exécute fn dans une transaction qui réserve l'écriture dès le début. */
export function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
