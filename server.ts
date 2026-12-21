import dotenv from "dotenv";
dotenv.config();

import crypto from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import fs from "fs";
import db from "./src/db.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

// Use configured JWT_SECRET when set, otherwise generate an ephemeral in-memory secret
const JWT_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length > 0
    ? process.env.JWT_SECRET.trim()
    : crypto.randomBytes(32).toString("hex");

const ADMIN_USERNAME_ENV = (process.env.ADMIN_USERNAME || "admin").trim();
const ADMIN_PASSWORD_HASH_ENV = (process.env.ADMIN_PASSWORD_HASH || "").trim();
const ADMIN_PASSWORD_ENV = (process.env.ADMIN_PASSWORD || "").trim();

interface AuthRequest extends Request {
  user?: { username: string };
}

interface AdminUserRow {
  id: number;
  username: string;
  password_hash: string;
}

const app = express();
app.set("trust proxy", 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    frameguard: false,
  })
);
app.use(express.json({ limit: "20kb" }));
app.use(express.urlencoded({ extended: false }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please wait a moment and try again." },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many sign-in attempts. Please wait before trying again." },
});

app.use("/api/", apiLimiter);

function clean(value: unknown, maxLength = 500): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function hasRequiredFields(body: Record<string, unknown>, fields: string[]): boolean {
  return fields.every((field) => clean(body[field]).length > 0);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasEnvAdminCredential(): boolean {
  return Boolean(ADMIN_PASSWORD_HASH_ENV || ADMIN_PASSWORD_ENV);
}

function getClaimedAdmin(): AdminUserRow | undefined {
  return db
    .prepare("SELECT id, username, password_hash FROM admin_users WHERE id = 1")
    .get() as AdminUserRow | undefined;
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function verifyAdminCredentials(username: string, password: string): Promise<boolean> {
  if (!username || !password || password.length > 200) return false;

  // Environment credentials always override any claimed first-run hash
  if (ADMIN_PASSWORD_HASH_ENV) {
    if (!timingSafeTextEqual(username, ADMIN_USERNAME_ENV)) return false;
    return bcrypt.compare(password, ADMIN_PASSWORD_HASH_ENV);
  }

  if (ADMIN_PASSWORD_ENV) {
    if (!timingSafeTextEqual(username, ADMIN_USERNAME_ENV)) return false;
    return timingSafeTextEqual(password, ADMIN_PASSWORD_ENV);
  }

  const claimed = getClaimedAdmin();
  if (!claimed) return false;
  if (!timingSafeTextEqual(username, claimed.username)) return false;
  return bcrypt.compare(password, claimed.password_hash);
}

function authenticate(req: AuthRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET) as { username?: string };
    if (!payload.username) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    req.user = { username: payload.username };
    next();
  } catch {
    res.status(401).json({ error: "Unauthorized" });
  }
}

function isValidCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parts = dateStr.split("-").map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// PUBLIC: SERVICES
app.get("/api/services", (_req: Request, res: Response) => {
  const services = db.prepare("SELECT id, name, description, price, duration FROM services ORDER BY id ASC").all();
  res.json(services);
});

// PUBLIC: PACKAGES
app.get("/api/packages", (_req: Request, res: Response) => {
  const packages = db.prepare("SELECT id, name, description, price FROM packages ORDER BY id ASC").all();
  res.json(packages);
});

interface ClinicSettingsRow {
  name: string;
  phone: string;
  email: string;
  address: string;
  hours: string;
}

function getClinicSettings(): ClinicSettingsRow {
  const row = db
    .prepare("SELECT name, phone, email, address, hours FROM clinic_settings WHERE id = 1")
    .get() as ClinicSettingsRow | undefined;

  if (row) return row;

  return {
    name: clean(process.env.CLINIC_NAME, 100) || "Harsha Clinic",
    phone: "",
    email: "",
    address: "",
    hours: "Monday – Saturday · 9:00 AM to 7:00 PM",
  };
}

// PUBLIC: CLINIC CONFIG (non-sensitive display fields only)
app.get("/api/clinic", (_req: Request, res: Response) => {
  res.json(getClinicSettings());
});

// PUBLIC: APPOINTMENT BOOKING
app.post("/api/appointments", (req: Request, res: Response) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload." });
    return;
  }

  if (!hasRequiredFields(req.body, ["name", "phone", "service", "appointment_date", "appointment_time"])) {
    res.status(400).json({ error: "Please complete all required fields." });
    return;
  }

  const name = clean(req.body.name, 100);
  const phone = clean(req.body.phone, 20);
  const email = clean(req.body.email, 150);
  const service = clean(req.body.service, 100);
  const date = clean(req.body.appointment_date, 10);
  const time = clean(req.body.appointment_time, 10);
  const message = clean(req.body.message, 500);

  if (!/^[0-9+()\-\s]{7,20}$/.test(phone)) {
    res.status(400).json({ error: "Please enter a valid phone number." });
    return;
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Please enter a valid email address." });
    return;
  }

  if (!isValidCalendarDate(date) || !/^\d{2}:\d{2}$/.test(time)) {
    res.status(400).json({ error: "Invalid appointment date or time." });
    return;
  }

  const [hours, minutes] = time.split(":").map(Number);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    res.status(400).json({ error: "Invalid appointment time." });
    return;
  }

  if (date < todayIsoDate()) {
    res.status(400).json({ error: "Please choose today or an upcoming date." });
    return;
  }

  const serviceExists = db.prepare("SELECT id FROM services WHERE name = ?").get(service);
  if (!serviceExists) {
    res.status(400).json({ error: "Please select a valid treatment from the list." });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO appointments
       (name, phone, email, service, appointment_date, appointment_time, message)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(name, phone, email, service, date, time, message);

  res.status(201).json({
    success: true,
    message: "Appointment request submitted. Our clinic team will contact you shortly to confirm.",
    appointmentId: Number(result.lastInsertRowid),
  });
});

// PUBLIC: CONTACT ENQUIRY
app.post("/api/enquiries", (req: Request, res: Response) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload." });
    return;
  }

  if (!hasRequiredFields(req.body, ["name", "phone", "message"])) {
    res.status(400).json({ error: "Please complete all required fields." });
    return;
  }

  const name = clean(req.body.name, 100);
  const phone = clean(req.body.phone, 20);
  const email = clean(req.body.email, 150);
  const message = clean(req.body.message, 1000);

  if (!/^[0-9+()\-\s]{7,20}$/.test(phone)) {
    res.status(400).json({ error: "Please enter a valid phone number." });
    return;
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Please enter a valid email address." });
    return;
  }

  const result = db
    .prepare("INSERT INTO enquiries (name, phone, email, message) VALUES (?, ?, ?, ?)")
    .run(name, phone, email, message);

  res.status(201).json({
    success: true,
    message: "Your enquiry has been received. We will reply shortly.",
    enquiryId: Number(result.lastInsertRowid),
  });
});

// ADMIN: SETUP STATUS (public, reveals only whether initial setup is needed)
app.get("/api/admin/status", (_req: Request, res: Response) => {
  const configured = hasEnvAdminCredential() || Boolean(getClaimedAdmin());
  res.json({
    needsSetup: !configured,
    usesEnvConfig: hasEnvAdminCredential(),
  });
});

// ADMIN: ONE-TIME FIRST-RUN CLAIM (locked once env credentials or claimed hash exist)
app.post("/api/admin/setup", authLimiter, async (req: Request, res: Response) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload." });
    return;
  }

  if (hasEnvAdminCredential() || getClaimedAdmin()) {
    res.status(403).json({ error: "Admin account is already configured." });
    return;
  }

  const username = clean(req.body.username, 100) || "admin";
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (username.length < 3) {
    res.status(400).json({ error: "Username must be at least 3 characters." });
    return;
  }

  if (password.length < 8 || password.length > 200) {
    res.status(400).json({ error: "Password must be at least 8 characters." });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  try {
    db.prepare("INSERT INTO admin_users (id, username, password_hash) VALUES (1, ?, ?)").run(
      username,
      passwordHash
    );
  } catch {
    res.status(403).json({ error: "Admin account is already configured." });
    return;
  }

  const token = jwt.sign({ username }, JWT_SECRET, { expiresIn: "8h" });
  res.status(201).json({ success: true, token, username });
});

// ADMIN: LOGIN
app.post("/api/admin/login", authLimiter, async (req: Request, res: Response) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload." });
    return;
  }

  const username = clean(req.body.username, 100);
  const password = typeof req.body.password === "string" ? req.body.password : "";

  const valid = await verifyAdminCredentials(username, password);
  if (!valid) {
    res.status(401).json({ error: "Invalid username or password." });
    return;
  }

  const token = jwt.sign({ username }, JWT_SECRET, { expiresIn: "8h" });
  res.json({ success: true, token, username });
});

// ADMIN: DASHBOARD DATA
app.get("/api/admin/dashboard", authenticate, (req: AuthRequest, res: Response) => {
  const appointments = db
    .prepare("SELECT * FROM appointments ORDER BY created_at DESC, id DESC")
    .all();
  const enquiries = db
    .prepare("SELECT * FROM enquiries ORDER BY created_at DESC, id DESC")
    .all();
  const services = db.prepare("SELECT * FROM services ORDER BY id ASC").all();
  const packages = db.prepare("SELECT * FROM packages ORDER BY id ASC").all();

  res.json({
    username: req.user?.username || "admin",
    usesEnvConfig: hasEnvAdminCredential(),
    clinic: getClinicSettings(),
    appointments,
    enquiries,
    services,
    packages,
  });
});

// ADMIN: UPDATE CLINIC SETTINGS
app.put("/api/admin/clinic", authenticate, (req: AuthRequest, res: Response) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload." });
    return;
  }

  const name = clean(req.body.name, 100);
  const phone = clean(req.body.phone, 40);
  const email = clean(req.body.email, 150);
  const address = clean(req.body.address, 300);
  const hours = clean(req.body.hours, 150);

  if (!name) {
    res.status(400).json({ error: "Clinic name is required." });
    return;
  }

  if (phone && !/^[0-9+()\-\s,]{6,40}$/.test(phone)) {
    res.status(400).json({ error: "Please enter a valid clinic phone number." });
    return;
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Please enter a valid clinic email address." });
    return;
  }

  db.prepare(`
    INSERT INTO clinic_settings (id, name, phone, email, address, hours, updated_at)
    VALUES (1, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      phone = excluded.phone,
      email = excluded.email,
      address = excluded.address,
      hours = excluded.hours,
      updated_at = CURRENT_TIMESTAMP
  `).run(name, phone, email, address, hours);

  res.json({ success: true, clinic: getClinicSettings() });
});

// ADMIN: CHANGE PASSWORD (for DB-backed claimed admin account)
app.post("/api/admin/password", authenticate, authLimiter, async (req: AuthRequest, res: Response) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload." });
    return;
  }

  if (hasEnvAdminCredential()) {
    res.status(409).json({
      error:
        "Admin credentials are currently managed by environment secrets. Update ADMIN_PASSWORD or ADMIN_PASSWORD_HASH in Settings → Secrets to change your password.",
    });
    return;
  }

  const currentPassword =
    typeof req.body.currentPassword === "string" ? req.body.currentPassword : "";
  const newPassword =
    typeof req.body.newPassword === "string" ? req.body.newPassword : "";

  if (!currentPassword || currentPassword.length > 200) {
    res.status(400).json({ error: "Please enter your current password." });
    return;
  }

  if (newPassword.length < 8 || newPassword.length > 200) {
    res.status(400).json({ error: "New password must be at least 8 characters." });
    return;
  }

  const claimed = getClaimedAdmin();
  if (!claimed) {
    res.status(404).json({ error: "Admin account not found." });
    return;
  }

  const matches = await bcrypt.compare(currentPassword, claimed.password_hash);
  if (!matches) {
    res.status(401).json({ error: "Current password is incorrect." });
    return;
  }

  const newHash = await bcrypt.hash(newPassword, 12);
  db.prepare("UPDATE admin_users SET password_hash = ? WHERE id = 1").run(newHash);

  res.json({ success: true, message: "Admin password updated successfully." });
});

// ADMIN: GENERATE BCRYPT HASH (helper for updating ADMIN_PASSWORD_HASH secret)
app.post("/api/admin/hash-password", authenticate, authLimiter, async (req: AuthRequest, res: Response) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload." });
    return;
  }

  const password = typeof req.body.password === "string" ? req.body.password : "";
  if (password.length < 8 || password.length > 200) {
    res.status(400).json({ error: "Password must be at least 8 characters." });
    return;
  }

  const hash = await bcrypt.hash(password, 12);
  res.json({ hash });
});

// ADMIN: UPDATE APPOINTMENT STATUS
app.patch("/api/admin/appointments/:id", authenticate, (req: AuthRequest, res: Response) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload." });
    return;
  }

  const id = Number(req.params.id);
  const status = clean(req.body.status, 30);
  const allowed = ["Pending", "Confirmed", "Completed", "Cancelled"];

  if (!Number.isInteger(id) || id <= 0 || !allowed.includes(status)) {
    res.status(400).json({ error: "Invalid appointment update." });
    return;
  }

  const result = db.prepare("UPDATE appointments SET status = ? WHERE id = ?").run(status, id);
  if (!result.changes) {
    res.status(404).json({ error: "Appointment not found." });
    return;
  }

  res.json({ success: true });
});

// ADMIN: DELETE APPOINTMENT
app.delete("/api/admin/appointments/:id", authenticate, (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid appointment ID." });
    return;
  }

  const result = db.prepare("DELETE FROM appointments WHERE id = ?").run(id);
  if (!result.changes) {
    res.status(404).json({ error: "Appointment not found." });
    return;
  }

  res.json({ success: true });
});

// ADMIN: CREATE SERVICE
app.post("/api/admin/services", authenticate, (req: AuthRequest, res: Response) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload." });
    return;
  }

  const name = clean(req.body.name, 100);
  const description = clean(req.body.description, 500);
  const duration = clean(req.body.duration, 50);
  const price = Number(req.body.price);

  if (!name || !Number.isFinite(price) || price < 0 || price > 1000000) {
    res.status(400).json({ error: "Please provide a valid service name and price." });
    return;
  }

  const result = db
    .prepare("INSERT INTO services (name, description, price, duration) VALUES (?, ?, ?, ?)")
    .run(name, description, price, duration);

  res.status(201).json({ success: true, id: Number(result.lastInsertRowid) });
});

// ADMIN: UPDATE SERVICE
app.put("/api/admin/services/:id", authenticate, (req: AuthRequest, res: Response) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload." });
    return;
  }

  const id = Number(req.params.id);
  const name = clean(req.body.name, 100);
  const description = clean(req.body.description, 500);
  const duration = clean(req.body.duration, 50);
  const price = Number(req.body.price);

  if (!Number.isInteger(id) || id <= 0 || !name || !Number.isFinite(price) || price < 0 || price > 1000000) {
    res.status(400).json({ error: "Invalid service details." });
    return;
  }

  const result = db
    .prepare("UPDATE services SET name = ?, description = ?, price = ?, duration = ? WHERE id = ?")
    .run(name, description, price, duration, id);

  if (!result.changes) {
    res.status(404).json({ error: "Service not found." });
    return;
  }

  res.json({ success: true });
});

// ADMIN: DELETE SERVICE
app.delete("/api/admin/services/:id", authenticate, (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid service ID." });
    return;
  }

  const result = db.prepare("DELETE FROM services WHERE id = ?").run(id);
  if (!result.changes) {
    res.status(404).json({ error: "Service not found." });
    return;
  }

  res.json({ success: true });
});

// ADMIN: CREATE PACKAGE
app.post("/api/admin/packages", authenticate, (req: AuthRequest, res: Response) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload." });
    return;
  }

  const name = clean(req.body.name, 100);
  const description = clean(req.body.description, 500);
  const price = Number(req.body.price);

  if (!name || !Number.isFinite(price) || price < 0 || price > 1000000) {
    res.status(400).json({ error: "Please provide a valid package name and price." });
    return;
  }

  const result = db
    .prepare("INSERT INTO packages (name, description, price) VALUES (?, ?, ?)")
    .run(name, description, price);

  res.status(201).json({ success: true, id: Number(result.lastInsertRowid) });
});

// ADMIN: UPDATE PACKAGE
app.put("/api/admin/packages/:id", authenticate, (req: AuthRequest, res: Response) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: "Invalid request payload." });
    return;
  }

  const id = Number(req.params.id);
  const name = clean(req.body.name, 100);
  const description = clean(req.body.description, 500);
  const price = Number(req.body.price);

  if (!Number.isInteger(id) || id <= 0 || !name || !Number.isFinite(price) || price < 0 || price > 1000000) {
    res.status(400).json({ error: "Invalid package details." });
    return;
  }

  const result = db
    .prepare("UPDATE packages SET name = ?, description = ?, price = ? WHERE id = ?")
    .run(name, description, price, id);

  if (!result.changes) {
    res.status(404).json({ error: "Package not found." });
    return;
  }

  res.json({ success: true });
});

// ADMIN: DELETE PACKAGE
app.delete("/api/admin/packages/:id", authenticate, (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid package ID." });
    return;
  }

  const result = db.prepare("DELETE FROM packages WHERE id = ?").run(id);
  if (!result.changes) {
    res.status(404).json({ error: "Package not found." });
    return;
  }

  res.json({ success: true });
});

// ADMIN: DELETE ENQUIRY
app.delete("/api/admin/enquiries/:id", authenticate, (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid enquiry ID." });
    return;
  }

  const result = db.prepare("DELETE FROM enquiries WHERE id = ?").run(id);
  if (!result.changes) {
    res.status(404).json({ error: "Enquiry not found." });
    return;
  }

  res.json({ success: true });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Harsha Clinic running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
