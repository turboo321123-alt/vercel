import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.resolve(__dirname, "../harsha-clinic.db");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  price REAL NOT NULL DEFAULT 0,
  duration TEXT
);

CREATE TABLE IF NOT EXISTS packages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  price REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  service TEXT NOT NULL,
  appointment_date TEXT NOT NULL,
  appointment_time TEXT NOT NULL,
  message TEXT,
  status TEXT DEFAULT 'Pending',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  message TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_users (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS clinic_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL DEFAULT 'Harsha Clinic',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  hours TEXT NOT NULL DEFAULT 'Monday – Saturday · 9:00 AM to 7:00 PM',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

const serviceCount = (
  db.prepare("SELECT COUNT(*) AS count FROM services").get() as { count: number }
).count;

if (serviceCount === 0) {
  const insert = db.prepare(`
    INSERT INTO services (name, description, price, duration)
    VALUES (?, ?, ?, ?)
  `);

  insert.run(
    "Physiotherapy Consultation",
    "Comprehensive initial movement assessment, clinical diagnosis, and personalized recovery planning.",
    500,
    "30 minutes"
  );

  insert.run(
    "Back Pain Treatment",
    "Targeted manual therapy, spine mobilization, and strengthening exercises for lasting lower and upper back relief.",
    700,
    "45 minutes"
  );

  insert.run(
    "Sports Injury Rehabilitation",
    "Progressive strength, stability, and return-to-sport conditioning tailored for athletic injuries.",
    900,
    "45 minutes"
  );

  insert.run(
    "Neck Pain Treatment",
    "Gentle cervical mobilization, soft-tissue release, and ergonomic exercises to relieve tension and stiffness.",
    600,
    "30 minutes"
  );

  insert.run(
    "Posture Correction",
    "Detailed spinal alignment screening paired with practical daily corrective movement coaching.",
    600,
    "30 minutes"
  );
}

const packageCount = (
  db.prepare("SELECT COUNT(*) AS count FROM packages").get() as { count: number }
).count;

if (packageCount === 0) {
  const insert = db.prepare(`
    INSERT INTO packages (name, description, price)
    VALUES (?, ?, ?)
  `);

  insert.run(
    "Basic Recovery",
    "3 personalized physiotherapy sessions ideal for acute strain, tension relief, and guided recovery starts.",
    1800
  );

  insert.run(
    "Advanced Recovery",
    "5 structured rehabilitation sessions designed for persistent back, neck, or joint discomfort.",
    3500
  );

  insert.run(
    "Complete Wellness",
    "10 full-spectrum physiotherapy sessions for long-term sports rehabilitation, mobility, and injury prevention.",
    6500
  );
}

const settingsExists = db
  .prepare("SELECT id FROM clinic_settings WHERE id = 1")
  .get();

if (!settingsExists) {
  db.prepare(`
    INSERT INTO clinic_settings (id, name, phone, email, address, hours)
    VALUES (1, ?, ?, ?, ?, ?)
  `).run(
    process.env.CLINIC_NAME?.trim() || "Harsha Clinic",
    "",
    "",
    "",
    "Monday – Saturday · 9:00 AM to 7:00 PM"
  );
}

export default db;
