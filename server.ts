import crypto from "node:crypto";
import http from "node:http";
import dotenv from "dotenv";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

dotenv.config({ path: ".env.local" });
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = process.env.GEMINI_MODEL?.trim() || "gemini-4-hydrogen";
const MAX_IMAGE_BASE64_LENGTH = 11_000_000; // ~8 MB decoded limit
const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

// Public catalog matching virtualspredictor.com live /api/public/site
const PLANS = [
  {
    id: "4fa650d1-4924-45ee-ac9d-f3250b840a06",
    name: "Gold",
    price: 300,
    credits: 3,
    features: [
      "3 instant AI slip analyses",
      "Top 2 high-confidence fixture picks per upload",
      "SportyBet Instant Football OCR engine",
    ],
    active: true,
    is_popular: false,
    sort_order: 1,
  },
  {
    id: "2151b651-27e6-443b-bf36-8db5933128d7",
    name: "Platinum",
    price: 500,
    credits: 5,
    features: [
      "5 instant AI slip analyses",
      "Priority multimodal fixture extraction",
      "Top 2 picks with odds & rationale",
    ],
    active: true,
    is_popular: true,
    sort_order: 2,
  },
  {
    id: "76dcc6b4-c9a6-4870-b66f-90ab2bdddc7f",
    name: "Diamond",
    price: 1000,
    credits: 10,
    features: [
      "10 instant AI slip analyses",
      "Best value per Diamond credit",
      "Full dashboard history & top 2 picks",
    ],
    active: true,
    is_popular: false,
    sort_order: 3,
  },
];

const WIN_TICKER = {
  enabled: true,
  items: [
    { match: "MUN vs BAR", status: "Won", currency: "GHS", amount: "2,560.00" },
    { match: "PSG vs INT", status: "Won", currency: "GHS", amount: "1,850.00" },
    { match: "LIV vs CHE", status: "Won", currency: "GHS", amount: "2,100.00" },
  ],
  teamColor: "#FFFFFF",
  moneyColor: "#FFD400",
  statusColor: "#FFE9E9",
  bgFrom: "#C1121F",
  bgTo: "#8B0A14",
  glowColor: "#FF2A38",
  uppercase: true,
  italic: false,
  bold: true,
  fontSize: 12,
  letterSpacing: 0.18,
  speed: 22,
};

const CONTACT_ADMIN = {
  label: "Contact Admin on Telegram",
  url: "https://t.me/stanleyvirtual",
  enabled: true,
};

const GHANA_MANUAL = {
  network: "MTN" as "MTN" | "Telecel",
  ctaLabel: "Pay via Mobile Money (Ghana)",
  accountName: "Instant Virtuals Hub",
  accountNumber: "024 000 0000",
  instructions:
    "Send the exact GH₵ amount to the MoMo number above and submit your sender name and screenshot.",
};

const NIGERIA_MANUAL = {
  ctaLabel: "Pay via Bank Transfer (Nigeria)",
  bankName: "OPay / Access Bank",
  accountName: "Instant Virtuals Hub",
  accountNumber: "0123456789",
  fallbackRate: 105,
  instructions:
    "Transfer the exact NGN equivalent and submit your sender name for quick admin confirmation.",
};

const SHINOBI_PAY_STATE = {
  enabled: false,
  liveSecretKey: "",
  webhookSecret: "",
};

const REGISTRATION_FEE_STATE = {
  enabled: false,
  amountGhs: 50,
};

type UserRole = "member" | "admin" | "owner";

interface StoredUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  passwordSalt: string;
  passwordHash: string;
  credits: number;
  is_verified: boolean;
  is_active: boolean;
  is_suspended: boolean;
  created_at: string;
  last_active_at: string;
}

interface StoredAnalysis {
  id: string;
  userId: string;
  created_at: string;
  confidence: number;
  result: {
    enough_games: boolean;
    confidence: number;
    picks: Array<{
      fixture: string;
      market: string;
      prediction: string;
      odds: string;
      confidence: number;
      reason: string;
    }>;
  };
}

interface StoredPayment {
  id: string;
  userId: string;
  tx_ref: string;
  kind: string;
  amount: number;
  currency: string;
  status: "approved" | "pending" | "rejected";
  created_at: string;
  sender_name: string | null;
  credits_requested: number;
  provider: string;
  admin_note: string | null;
  screenshot_url: string | null;
  credited: boolean;
  confirmation_seen?: boolean;
}

interface StoredNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  read: boolean;
  created_at: string;
}

const usersByEmail = new Map<string, StoredUser>();
const usersById = new Map<string, StoredUser>();
const sessionsByHash = new Map<string, { userId: string; expiresAt: number }>();
const analysesByUser = new Map<string, StoredAnalysis[]>();
const paymentsByUser = new Map<string, StoredPayment[]>();
const paymentsById = new Map<string, StoredPayment>();
const notificationsByUser = new Map<string, StoredNotification[]>();

const DATA_DIR = process.env.DATA_DIR?.trim()
  ? path.resolve(process.env.DATA_DIR.trim())
  : path.resolve(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "database.json");
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
let lastSyncedMtimeMs = 0;
let mysqlPool: Pool | null = null;
let lastSyncedMysqlRev = -1;
let persistQueue: Promise<void> = Promise.resolve();

interface PersistedDatabase {
  version: 1;
  users: StoredUser[];
  sessions: Array<{ tokenHash: string; userId: string; expiresAt: number }>;
  analyses: Record<string, StoredAnalysis[]>;
  payments: Record<string, StoredPayment[]>;
  notifications: Record<string, StoredNotification[]>;
  settings: {
    plans: typeof PLANS;
    winTicker: typeof WIN_TICKER;
    contactAdmin: typeof CONTACT_ADMIN;
    ghanaManual: typeof GHANA_MANUAL;
    nigeriaManual: typeof NIGERIA_MANUAL;
    shinobiPay: typeof SHINOBI_PAY_STATE;
    registrationFee: typeof REGISTRATION_FEE_STATE;
  };
}

function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function getMysqlConfig():
  | { uri: string }
  | { host: string; port: number; user: string; password: string; database: string }
  | null {
  const uri = process.env.MYSQL_URL?.trim();
  if (uri) return { uri };
  const user = process.env.MYSQL_USER?.trim() ?? "";
  const database = process.env.MYSQL_DATABASE?.trim() ?? "";
  if (!user || !database) return null;
  return {
    host: process.env.MYSQL_HOST?.trim() || "127.0.0.1",
    port: Number(process.env.MYSQL_PORT) || 3306,
    user,
    password: process.env.MYSQL_PASSWORD ?? "",
    database,
  };
}

function applyLoadedDatabase(parsed: Partial<PersistedDatabase>) {
  usersByEmail.clear();
  usersById.clear();
  sessionsByHash.clear();
  analysesByUser.clear();
  paymentsByUser.clear();
  paymentsById.clear();
  notificationsByUser.clear();

  if (Array.isArray(parsed.users)) {
    for (const u of parsed.users) {
      if (!u || typeof u.id !== "string" || typeof u.email !== "string") continue;
      const email = u.email.trim().toLowerCase();
      const normalized: StoredUser = { ...u, email };
      usersByEmail.set(email, normalized);
      usersById.set(normalized.id, normalized);
    }
  }

  const now = Date.now();
  if (Array.isArray(parsed.sessions)) {
    for (const s of parsed.sessions) {
      if (
        s &&
        typeof s.tokenHash === "string" &&
        typeof s.userId === "string" &&
        typeof s.expiresAt === "number" &&
        s.expiresAt > now &&
        usersById.has(s.userId)
      ) {
        sessionsByHash.set(s.tokenHash, {
          userId: s.userId,
          expiresAt: s.expiresAt,
        });
      }
    }
  }

  if (parsed.analyses && typeof parsed.analyses === "object") {
    for (const [uid, list] of Object.entries(parsed.analyses)) {
      if (Array.isArray(list)) analysesByUser.set(uid, list);
    }
  }

  if (parsed.payments && typeof parsed.payments === "object") {
    for (const [uid, list] of Object.entries(parsed.payments)) {
      if (!Array.isArray(list)) continue;
      for (const p of list) {
        if (p && typeof p.id === "string") {
          const normalizedPayment: StoredPayment = {
            ...p,
            confirmation_seen:
              typeof p.confirmation_seen === "boolean"
                ? p.confirmation_seen
                : true,
          };
          paymentsById.set(normalizedPayment.id, normalizedPayment);
        }
      }
      paymentsByUser.set(
        uid,
        list
          .filter((p) => p && typeof p.id === "string")
          .map((p) => paymentsById.get(p.id)!)
      );
    }
  }

  if (parsed.notifications && typeof parsed.notifications === "object") {
    for (const [uid, list] of Object.entries(parsed.notifications)) {
      if (Array.isArray(list)) notificationsByUser.set(uid, list);
    }
  }

  if (parsed.settings && typeof parsed.settings === "object") {
    const s = parsed.settings;
    if (Array.isArray(s.plans) && s.plans.length > 0) {
      PLANS.splice(0, PLANS.length, ...s.plans);
    }
    if (s.winTicker && typeof s.winTicker === "object") {
      Object.assign(WIN_TICKER, s.winTicker);
    }
    if (s.contactAdmin && typeof s.contactAdmin === "object") {
      Object.assign(CONTACT_ADMIN, s.contactAdmin);
    }
    if (s.ghanaManual && typeof s.ghanaManual === "object") {
      Object.assign(GHANA_MANUAL, s.ghanaManual);
    }
    if (s.nigeriaManual && typeof s.nigeriaManual === "object") {
      Object.assign(NIGERIA_MANUAL, s.nigeriaManual);
    }
    if (s.shinobiPay && typeof s.shinobiPay === "object") {
      Object.assign(SHINOBI_PAY_STATE, s.shinobiPay);
    }
    if (s.registrationFee && typeof s.registrationFee === "object") {
      Object.assign(REGISTRATION_FEE_STATE, s.registrationFee);
    }
  }
}

function loadFileDatabase(): void {
  if (!fs.existsSync(DB_FILE)) return;
  try {
    const stat = fs.statSync(DB_FILE);
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedDatabase>;
    applyLoadedDatabase(parsed);
    lastSyncedMtimeMs = stat.mtimeMs;
  } catch (err) {
    console.error("[db] Failed to load database.json:", err);
  }
}

function buildPersistedPayload(): PersistedDatabase {
  const now = Date.now();
  const sessions: PersistedDatabase["sessions"] = [];
  for (const [tokenHash, entry] of sessionsByHash.entries()) {
    if (entry.expiresAt > now) {
      sessions.push({
        tokenHash,
        userId: entry.userId,
        expiresAt: entry.expiresAt,
      });
    } else {
      sessionsByHash.delete(tokenHash);
    }
  }

  return {
    version: 1,
    users: Array.from(usersById.values()),
    sessions,
    analyses: Object.fromEntries(analysesByUser.entries()),
    payments: Object.fromEntries(paymentsByUser.entries()),
    notifications: Object.fromEntries(notificationsByUser.entries()),
    settings: {
      plans: PLANS,
      winTicker: WIN_TICKER,
      contactAdmin: CONTACT_ADMIN,
      ghanaManual: GHANA_MANUAL,
      nigeriaManual: NIGERIA_MANUAL,
      shinobiPay: SHINOBI_PAY_STATE,
      registrationFee: REGISTRATION_FEE_STATE,
    },
  };
}

function persistFileDatabase(): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    const payload = buildPersistedPayload();
    const tmpFile = path.join(
      DATA_DIR,
      `database.${process.pid}.${Date.now()}.tmp`
    );
    fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), {
      mode: 0o600,
    });
    fs.renameSync(tmpFile, DB_FILE);
    lastSyncedMtimeMs = fs.statSync(DB_FILE).mtimeMs;
  } catch (err) {
    console.error("[db] Failed to persist database.json:", err);
  }
}

async function initMysqlSchema(pool: Pool): Promise<void> {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS iv_meta (
      meta_key VARCHAR(64) PRIMARY KEY,
      meta_val BIGINT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS iv_users (
      id VARCHAR(64) PRIMARY KEY,
      email VARCHAR(255) NOT NULL UNIQUE,
      full_name VARCHAR(128) NOT NULL,
      role VARCHAR(16) NOT NULL,
      password_salt VARCHAR(64) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      credits INT NOT NULL DEFAULT 0,
      is_verified TINYINT(1) NOT NULL DEFAULT 1,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      is_suspended TINYINT(1) NOT NULL DEFAULT 0,
      created_at VARCHAR(64) NOT NULL,
      last_active_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS iv_sessions (
      token_hash VARCHAR(64) PRIMARY KEY,
      user_id VARCHAR(64) NOT NULL,
      expires_at BIGINT NOT NULL,
      INDEX idx_iv_sessions_user (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS iv_analyses (
      id VARCHAR(64) PRIMARY KEY,
      user_id VARCHAR(64) NOT NULL,
      created_at VARCHAR(64) NOT NULL,
      confidence INT NOT NULL,
      result_json LONGTEXT NOT NULL,
      INDEX idx_iv_analyses_user (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS iv_payments (
      id VARCHAR(64) PRIMARY KEY,
      user_id VARCHAR(64) NOT NULL,
      tx_ref VARCHAR(64) NOT NULL,
      kind VARCHAR(128) NOT NULL,
      amount INT NOT NULL,
      currency VARCHAR(16) NOT NULL,
      status VARCHAR(32) NOT NULL,
      created_at VARCHAR(64) NOT NULL,
      sender_name VARCHAR(128),
      credits_requested INT NOT NULL,
      provider VARCHAR(64) NOT NULL,
      admin_note VARCHAR(255),
      screenshot_url LONGTEXT,
      credited TINYINT(1) NOT NULL DEFAULT 0,
      confirmation_seen TINYINT(1) NOT NULL DEFAULT 1,
      INDEX idx_iv_payments_user (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  const [confirmColRows] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'iv_payments'
       AND COLUMN_NAME = 'confirmation_seen'`
  );
  if (Number(confirmColRows[0]?.cnt ?? 0) === 0) {
    await pool.execute(
      "ALTER TABLE iv_payments ADD COLUMN confirmation_seen TINYINT(1) NOT NULL DEFAULT 1"
    );
  }
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS iv_notifications (
      id VARCHAR(64) PRIMARY KEY,
      user_id VARCHAR(64) NOT NULL,
      title VARCHAR(255) NOT NULL,
      body TEXT NOT NULL,
      is_read TINYINT(1) NOT NULL DEFAULT 0,
      created_at VARCHAR(64) NOT NULL,
      INDEX idx_iv_notifications_user (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS iv_settings (
      setting_key VARCHAR(64) PRIMARY KEY,
      value_json LONGTEXT NOT NULL,
      updated_at VARCHAR(64) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

async function loadFromMysql(pool: Pool): Promise<void> {
  const [userRows] = await pool.query<RowDataPacket[]>(
    "SELECT id, email, full_name, role, password_salt, password_hash, credits, is_verified, is_active, is_suspended, created_at, last_active_at FROM iv_users"
  );
  const [sessionRows] = await pool.query<RowDataPacket[]>(
    "SELECT token_hash, user_id, expires_at FROM iv_sessions WHERE expires_at > ?",
    [Date.now()]
  );
  const [analysisRows] = await pool.query<RowDataPacket[]>(
    "SELECT id, user_id, created_at, confidence, result_json FROM iv_analyses ORDER BY created_at DESC"
  );
  const [paymentRows] = await pool.query<RowDataPacket[]>(
    "SELECT id, user_id, tx_ref, kind, amount, currency, status, created_at, sender_name, credits_requested, provider, admin_note, screenshot_url, credited, confirmation_seen FROM iv_payments ORDER BY created_at DESC"
  );
  const [notifRows] = await pool.query<RowDataPacket[]>(
    "SELECT id, user_id, title, body, is_read, created_at FROM iv_notifications ORDER BY created_at DESC"
  );
  const [settingRows] = await pool.query<RowDataPacket[]>(
    "SELECT setting_key, value_json FROM iv_settings"
  );
  const [metaRows] = await pool.query<RowDataPacket[]>(
    "SELECT meta_val FROM iv_meta WHERE meta_key = 'revision'"
  );

  const users: StoredUser[] = userRows.map((r) => ({
    id: String(r.id),
    email: String(r.email).trim().toLowerCase(),
    full_name: String(r.full_name),
    role: (r.role === "owner" || r.role === "admin" ? r.role : "member") as UserRole,
    passwordSalt: String(r.password_salt),
    passwordHash: String(r.password_hash),
    credits: Number(r.credits) || 0,
    is_verified: Boolean(r.is_verified),
    is_active: Boolean(r.is_active),
    is_suspended: Boolean(r.is_suspended),
    created_at: String(r.created_at),
    last_active_at: String(r.last_active_at),
  }));

  const sessions = sessionRows.map((r) => ({
    tokenHash: String(r.token_hash),
    userId: String(r.user_id),
    expiresAt: Number(r.expires_at),
  }));

  const analyses: Record<string, StoredAnalysis[]> = {};
  for (const r of analysisRows) {
    const uid = String(r.user_id);
    if (!analyses[uid]) analyses[uid] = [];
    try {
      analyses[uid].push({
        id: String(r.id),
        userId: uid,
        created_at: String(r.created_at),
        confidence: Number(r.confidence) || 0,
        result: JSON.parse(String(r.result_json)) as StoredAnalysis["result"],
      });
    } catch {
      // Skip malformed row
    }
  }

  const payments: Record<string, StoredPayment[]> = {};
  for (const r of paymentRows) {
    const uid = String(r.user_id);
    if (!payments[uid]) payments[uid] = [];
    payments[uid].push({
      id: String(r.id),
      userId: uid,
      tx_ref: String(r.tx_ref),
      kind: String(r.kind),
      amount: Number(r.amount) || 0,
      currency: String(r.currency),
      status: (r.status === "approved" || r.status === "rejected"
        ? r.status
        : "pending") as StoredPayment["status"],
      created_at: String(r.created_at),
      sender_name: r.sender_name ? String(r.sender_name) : null,
      credits_requested: Number(r.credits_requested) || 0,
      provider: String(r.provider),
      admin_note: r.admin_note ? String(r.admin_note) : null,
      screenshot_url: r.screenshot_url ? String(r.screenshot_url) : null,
      credited: Boolean(r.credited),
      confirmation_seen:
        r.confirmation_seen === undefined
          ? true
          : Boolean(r.confirmation_seen),
    });
  }

  const notifications: Record<string, StoredNotification[]> = {};
  for (const r of notifRows) {
    const uid = String(r.user_id);
    if (!notifications[uid]) notifications[uid] = [];
    notifications[uid].push({
      id: String(r.id),
      userId: uid,
      title: String(r.title),
      body: String(r.body),
      read: Boolean(r.is_read),
      created_at: String(r.created_at),
    });
  }

  const settings: Record<string, unknown> = {};
  for (const r of settingRows) {
    try {
      settings[String(r.setting_key)] = JSON.parse(String(r.value_json));
    } catch {
      // Skip malformed setting
    }
  }

  applyLoadedDatabase({
    users,
    sessions,
    analyses,
    payments,
    notifications,
    settings: settings as PersistedDatabase["settings"],
  });

  lastSyncedMysqlRev = metaRows[0] ? Number(metaRows[0].meta_val) || 0 : 0;
}

async function persistMysql(pool: Pool): Promise<void> {
  const payload = buildPersistedPayload();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    for (const u of payload.users) {
      await conn.execute(
        `INSERT INTO iv_users
          (id, email, full_name, role, password_salt, password_hash, credits, is_verified, is_active, is_suspended, created_at, last_active_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
          email = VALUES(email),
          full_name = VALUES(full_name),
          role = VALUES(role),
          password_salt = VALUES(password_salt),
          password_hash = VALUES(password_hash),
          credits = VALUES(credits),
          is_verified = VALUES(is_verified),
          is_active = VALUES(is_active),
          is_suspended = VALUES(is_suspended),
          last_active_at = VALUES(last_active_at)`,
        [
          u.id,
          u.email,
          u.full_name,
          u.role,
          u.passwordSalt,
          u.passwordHash,
          u.credits,
          u.is_verified ? 1 : 0,
          u.is_active ? 1 : 0,
          u.is_suspended ? 1 : 0,
          u.created_at,
          u.last_active_at,
        ]
      );
    }

    await conn.execute("DELETE FROM iv_sessions");
    for (const s of payload.sessions) {
      await conn.execute(
        "INSERT INTO iv_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
        [s.tokenHash, s.userId, s.expiresAt]
      );
    }

    for (const list of Object.values(payload.analyses)) {
      for (const a of list) {
        await conn.execute(
          `INSERT IGNORE INTO iv_analyses
            (id, user_id, created_at, confidence, result_json)
           VALUES (?, ?, ?, ?, ?)`,
          [a.id, a.userId, a.created_at, a.confidence, JSON.stringify(a.result)]
        );
      }
    }

    for (const list of Object.values(payload.payments)) {
      for (const p of list) {
        await conn.execute(
          `INSERT INTO iv_payments
            (id, user_id, tx_ref, kind, amount, currency, status, created_at, sender_name, credits_requested, provider, admin_note, screenshot_url, credited, confirmation_seen)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
            status = VALUES(status),
            admin_note = VALUES(admin_note),
            credited = VALUES(credited),
            confirmation_seen = VALUES(confirmation_seen)`,
          [
            p.id,
            p.userId,
            p.tx_ref,
            p.kind,
            p.amount,
            p.currency,
            p.status,
            p.created_at,
            p.sender_name,
            p.credits_requested,
            p.provider,
            p.admin_note,
            p.screenshot_url,
            p.credited ? 1 : 0,
            p.confirmation_seen === false ? 0 : 1,
          ]
        );
      }
    }

    for (const list of Object.values(payload.notifications)) {
      for (const n of list) {
        await conn.execute(
          `INSERT INTO iv_notifications
            (id, user_id, title, body, is_read, created_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
            is_read = VALUES(is_read)`,
          [n.id, n.userId, n.title, n.body, n.read ? 1 : 0, n.created_at]
        );
      }
    }

    const nowIso = new Date().toISOString();
    const settingEntries: Array<[string, unknown]> = [
      ["plans", payload.settings.plans],
      ["winTicker", payload.settings.winTicker],
      ["contactAdmin", payload.settings.contactAdmin],
      ["ghanaManual", payload.settings.ghanaManual],
      ["nigeriaManual", payload.settings.nigeriaManual],
      ["shinobiPay", payload.settings.shinobiPay],
      ["registrationFee", payload.settings.registrationFee],
    ];
    for (const [key, val] of settingEntries) {
      await conn.execute(
        `INSERT INTO iv_settings (setting_key, value_json, updated_at)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
          value_json = VALUES(value_json),
          updated_at = VALUES(updated_at)`,
        [key, JSON.stringify(val), nowIso]
      );
    }

    await conn.execute(
      `INSERT INTO iv_meta (meta_key, meta_val) VALUES ('revision', 1)
       ON DUPLICATE KEY UPDATE meta_val = meta_val + 1`
    );
    const [revRows] = await conn.query<RowDataPacket[]>(
      "SELECT meta_val FROM iv_meta WHERE meta_key = 'revision'"
    );
    lastSyncedMysqlRev = revRows[0] ? Number(revRows[0].meta_val) || 1 : 1;

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function syncDatabaseIfChanged(): Promise<void> {
  if (mysqlPool) {
    try {
      const [rows] = await mysqlPool.query<RowDataPacket[]>(
        "SELECT meta_val FROM iv_meta WHERE meta_key = 'revision'"
      );
      const rev = rows[0] ? Number(rows[0].meta_val) || 0 : 0;
      if (rev !== lastSyncedMysqlRev) {
        await loadFromMysql(mysqlPool);
      }
    } catch (err) {
      console.error("[db] Failed to sync from MySQL:", err);
    }
    return;
  }

  try {
    if (!fs.existsSync(DB_FILE)) return;
    const stat = fs.statSync(DB_FILE);
    if (stat.mtimeMs !== lastSyncedMtimeMs) {
      loadFileDatabase();
    }
  } catch (err) {
    console.error("[db] Failed to check database.json mtime:", err);
  }
}

function persistDatabase(): Promise<void> {
  persistQueue = persistQueue
    .then(async () => {
      if (mysqlPool) {
        await persistMysql(mysqlPool);
      } else {
        persistFileDatabase();
      }
    })
    .catch((err) => {
      console.error("[db] Failed to persist database:", err);
    });
  return persistQueue;
}

function persistAnalysisOutcome(
  user: StoredUser,
  record: StoredAnalysis
): Promise<void> {
  persistQueue = persistQueue
    .then(async () => {
      if (!mysqlPool) {
        persistFileDatabase();
        return;
      }
      const conn = await mysqlPool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.execute(
          "UPDATE iv_users SET credits = ?, last_active_at = ? WHERE id = ?",
          [user.credits, user.last_active_at, user.id]
        );
        await conn.execute(
          `INSERT IGNORE INTO iv_analyses
            (id, user_id, created_at, confidence, result_json)
           VALUES (?, ?, ?, ?, ?)`,
          [
            record.id,
            record.userId,
            record.created_at,
            record.confidence,
            JSON.stringify(record.result),
          ]
        );
        await conn.execute(
          `INSERT INTO iv_meta (meta_key, meta_val) VALUES ('revision', 1)
           ON DUPLICATE KEY UPDATE meta_val = meta_val + 1`
        );
        const [revRows] = await conn.query<RowDataPacket[]>(
          "SELECT meta_val FROM iv_meta WHERE meta_key = 'revision'"
        );
        lastSyncedMysqlRev = revRows[0] ? Number(revRows[0].meta_val) || 1 : 1;
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    })
    .catch((err) => {
      console.error("[db] Failed to persist analysis outcome:", err);
    });
  return persistQueue;
}

async function initDatabase(): Promise<void> {
  const mysqlConfig = getMysqlConfig();
  if (mysqlConfig) {
    mysqlPool =
      "uri" in mysqlConfig
        ? mysql.createPool(mysqlConfig.uri)
        : mysql.createPool({
            host: mysqlConfig.host,
            port: mysqlConfig.port,
            user: mysqlConfig.user,
            password: mysqlConfig.password,
            database: mysqlConfig.database,
            waitForConnections: true,
            connectionLimit: 10,
            queueLimit: 0,
            enableKeepAlive: true,
            keepAliveInitialDelay: 10000,
          });

    await initMysqlSchema(mysqlPool);

    const [uRows] = await mysqlPool.query<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM iv_users"
    );
    const [sRows] = await mysqlPool.query<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM iv_settings"
    );
    const hasMysqlData =
      Number(uRows[0]?.cnt ?? 0) > 0 || Number(sRows[0]?.cnt ?? 0) > 0;

    if (!hasMysqlData) {
      if (fs.existsSync(DB_FILE)) {
        loadFileDatabase();
      }
      await persistMysql(mysqlPool);
    } else {
      await loadFromMysql(mysqlPool);
    }
    console.log("[db] Connected to MySQL database.");
    return;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  if (fs.existsSync(DB_FILE)) {
    loadFileDatabase();
  } else {
    persistFileDatabase();
  }
}

async function createSession(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(token);
  sessionsByHash.set(tokenHash, {
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  await persistDatabase();
  return token;
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, actualSalt, 64).toString("hex");
  return { salt: actualSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(storedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function safeSecretEqual(input: string, secret: string): boolean {
  const a = crypto.createHash("sha256").update(input).digest();
  const b = crypto.createHash("sha256").update(secret).digest();
  return crypto.timingSafeEqual(a, b);
}

function getEnvAdminConfig(): { configured: boolean; email: string; password: string } {
  const password = process.env.ADMIN_PASSWORD?.trim() ?? "";
  const email = (process.env.ADMIN_EMAIL?.trim() || "admin@instantvirtualpredictor.com").toLowerCase();
  return { configured: password.length > 0, email, password };
}

function hasClaimedOwner(): boolean {
  for (const user of usersById.values()) {
    if (user.role === "owner") return true;
  }
  return false;
}

async function ensureEnvOwnerUser(email: string, password: string): Promise<StoredUser> {
  const existing = usersByEmail.get(email);
  if (existing) {
    existing.role = "owner";
    existing.is_verified = true;
    existing.is_active = true;
    existing.is_suspended = false;
    existing.last_active_at = new Date().toISOString();
    await persistDatabase();
    return existing;
  }
  const { salt, hash } = hashPassword(password);
  const now = new Date().toISOString();
  const owner: StoredUser = {
    id: crypto.randomUUID(),
    email,
    full_name: "Site Owner",
    role: "owner",
    passwordSalt: salt,
    passwordHash: hash,
    credits: 10,
    is_verified: true,
    is_active: true,
    is_suspended: false,
    created_at: now,
    last_active_at: now,
  };
  usersByEmail.set(email, owner);
  usersById.set(owner.id, owner);
  analysesByUser.set(owner.id, []);
  paymentsByUser.set(owner.id, []);
  await persistDatabase();
  return owner;
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function toPublicUser(user: StoredUser) {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    role: user.role,
    credits: user.credits,
    is_verified: user.is_verified,
    is_active: user.is_active,
    is_suspended: user.is_suspended,
    created_at: user.created_at,
    last_active_at: user.last_active_at,
  };
}

function getAuthenticatedUser(req: Request): StoredUser | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  const tokenHash = hashSessionToken(token);
  const session = sessionsByHash.get(tokenHash);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessionsByHash.delete(tokenHash);
    persistDatabase();
    return null;
  }
  const user = usersById.get(session.userId) ?? null;
  if (user) {
    const nowMs = Date.now();
    const lastMs = Date.parse(user.last_active_at || "");
    user.last_active_at = new Date(nowMs).toISOString();
    if (!Number.isFinite(lastMs) || nowMs - lastMs > 60_000) {
      persistDatabase();
    }
  }
  return user;
}

function requireAdminUser(req: Request, res: Response): StoredUser | null {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: "Not authenticated." });
    return null;
  }
  if (user.role !== "admin" && user.role !== "owner") {
    res.status(403).json({ error: "This console is restricted to administrators." });
    return null;
  }
  return user;
}

function requireOwnerUser(req: Request, res: Response): StoredUser | null {
  const user = requireAdminUser(req, res);
  if (!user) return null;
  if (user.role !== "owner") {
    res.status(403).json({ error: "This action is restricted to the site owner." });
    return null;
  }
  return user;
}

function buildAdminSettingsPayload() {
  return {
    plans: PLANS,
    winTicker: WIN_TICKER,
    contactAdmin: CONTACT_ADMIN,
    ghanaManual: GHANA_MANUAL,
    nigeriaManual: NIGERIA_MANUAL,
    shinobiPay: {
      enabled: SHINOBI_PAY_STATE.enabled,
      hasLiveSecretKey: SHINOBI_PAY_STATE.liveSecretKey.length > 0,
      hasWebhookSecret: SHINOBI_PAY_STATE.webhookSecret.length > 0,
    },
    registrationFee: {
      enabled: REGISTRATION_FEE_STATE.enabled,
      amountGhs: REGISTRATION_FEE_STATE.amountGhs,
    },
  };
}

function addNotification(userId: string, title: string, body: string) {
  const list = notificationsByUser.get(userId) ?? [];
  list.unshift({
    id: crypto.randomUUID(),
    userId,
    title,
    body,
    read: false,
    created_at: new Date().toISOString(),
  });
  notificationsByUser.set(userId, list.slice(0, 20));
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("MISSING_API_KEY");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const SLIP_SYSTEM_INSTRUCTION = `You are an elite Virtual Football Quantitative & Odds Analyst specializing in SportyBet Instant Football and virtual sports betting screenshots.
Follow these strict rules when analyzing an uploaded screenshot:
1. Perform high-precision OCR across EVERY visible match row, extracting exact team names (or club codes like MUN, BAR, RMA, PSG, LIV, MCI, CHE, ARS, JUV, INT, BVB, BAY), active market header (1X2, Over/Under, Double Chance, GG/NG, Handicap, etc.), and all visible decimal odds.
2. Verify readability: if fewer than 2 clear, distinct football fixtures are readable in the image (e.g. blurry text, non-sports screenshot, or cropped single game), set enough_games to false, confidence to 0, and picks to [] — never fabricate fixtures or odds.
3. If 2 or more fixtures are readable, set enough_games to true. Evaluate EVERY visible match on the slip by computing vig-adjusted implied probabilities (p_i = (1 / odd_i) / sum(1 / odd_k)) and pricing skews between the favorite, draw, and underdog lines, then select ONLY the TOP 2 highest-conviction, lowest-variance picks across the entire screenshot (do not blindly pick the first two rows).
4. For each of the 2 picks return:
   - fixture: exact "Home Team vs Away Team" format matching the screenshot (keep clear club names or codes so crests resolve accurately).
   - market: exact market name ("1X2", "Double Chance", "Over/Under 2.5", "Over/Under 1.5", "GG/NG", etc.).
   - prediction: crisp betting call (e.g., "HOME WIN", "AWAY WIN", "1X", "X2", "OVER 2.5", "UNDER 2.5", "GG", "NG").
   - odds: the exact decimal odd visible in the screenshot for that selection (or "N/A" only if the selected derived market's odd is not printed).
   - confidence: calibrated integer between 60 and 92 reflecting implied probability strength (higher for strong favorites/double-chance edges, lower for tighter lines).
   - reason: sharp 1-2 sentence explanation referencing the exact visible odds and vig-adjusted implied probability edge.
5. Never invent team names, scores, league tables, or odds that do not appear in the screenshot.`;

const slipResponseSchema = {
  type: Type.OBJECT,
  properties: {
    enough_games: { type: Type.BOOLEAN },
    confidence: { type: Type.INTEGER },
    picks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          fixture: { type: Type.STRING },
          market: { type: Type.STRING },
          prediction: { type: Type.STRING },
          odds: { type: Type.STRING },
          confidence: { type: Type.INTEGER },
          reason: { type: Type.STRING },
        },
        required: ["fixture", "market", "prediction", "odds", "confidence", "reason"],
      },
    },
  },
  required: ["enough_games", "confidence", "picks"],
};

function isTransientError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const maybeStatus =
    (err as { status?: number; code?: number }).status ??
    (err as { code?: number }).code;
  if (maybeStatus === 500 || maybeStatus === 503 || maybeStatus === 504) {
    return true;
  }
  const message = String((err as { message?: string }).message ?? "");
  return /ECONNRESET|ETIMEDOUT|UNAVAILABLE|temporarily unavailable/i.test(message);
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isTransientError(err)) {
        const delayMs = 600 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function validateImagePayload(
  rawBase64: unknown,
  rawMimeType: unknown
): { ok: true; base64: string; mimeType: string } | { ok: false; error: string } {
  const normalizedMime =
    typeof rawMimeType === "string"
      ? rawMimeType.trim().toLowerCase() === "image/jpg"
        ? "image/jpeg"
        : rawMimeType.trim().toLowerCase()
      : "";
  if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
    return {
      ok: false,
      error: "Unsupported file format. Please upload a PNG, JPEG, or WebP screenshot.",
    };
  }
  if (typeof rawBase64 !== "string" || rawBase64.trim().length === 0) {
    return { ok: false, error: "Screenshot data is empty." };
  }
  const stripped = rawBase64
    .trim()
    .replace(/^data:image\/(?:png|jpeg|jpg|webp);base64,/i, "");

  if (stripped.length === 0 || stripped.length > MAX_IMAGE_BASE64_LENGTH) {
    return { ok: false, error: "Screenshot is too large — keep it under 5MB." };
  }
  if (!/^[A-Za-z0-9+/=\s]+$/.test(stripped)) {
    return { ok: false, error: "Invalid image encoding." };
  }

  return {
    ok: true,
    base64: stripped.replace(/\s+/g, ""),
    mimeType: normalizedMime,
  };
}

async function startServer() {
  await initDatabase();
  const app = express();
  app.use(express.json({ limit: "25mb" }));
  app.use("/api", (req: Request, _res: Response, next: NextFunction) => {
    void req;
    syncDatabaseIfChanged()
      .then(() => next())
      .catch(next);
  });

  // Health route
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      ready: Boolean(process.env.GEMINI_API_KEY?.trim()),
      model: MODEL_NAME,
      db: mysqlPool ? "mysql" : "file",
    });
  });

  // Public site configuration matching virtualspredictor.com
  app.get("/api/public/site", (_req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    const contactUrl =
      !CONTACT_ADMIN.url || CONTACT_ADMIN.url.trim() === "https://t.me/"
        ? "https://t.me/stanleyvirtual"
        : CONTACT_ADMIN.url;
    res.json({
      plans: PLANS.filter((p) => p.active),
      winTicker: WIN_TICKER,
      contactAdmin: {
        ...CONTACT_ADMIN,
        url: contactUrl,
      },
      ghanaManual: GHANA_MANUAL,
      nigeriaManual: NIGERIA_MANUAL,
      images: {
        emblem: "/assets/instant-football-emblem.png",
        heroPreview: "/assets/hero-preview.png",
        phoneMockup2: "/assets/phone-mockup-2.png",
      },
    });
  });

  // Sign up
  app.post("/api/auth/signup", async (req: Request, res: Response) => {
    const body = req.body as {
      email?: unknown;
      password?: unknown;
      fullName?: unknown;
    };
    const email =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const fullName =
      typeof body?.fullName === "string"
        ? body.fullName.trim().slice(0, 100)
        : "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) {
      res.status(400).json({ error: "Enter a valid email address." });
      return;
    }
    if (password.length < 6 || password.length > 72) {
      res
        .status(400)
        .json({ error: "Password must be between 6 and 72 characters." });
      return;
    }
    if (usersByEmail.has(email)) {
      res
        .status(409)
        .json({ error: "An account with that email already exists. Try logging in." });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const user: StoredUser = {
      id,
      email,
      full_name: fullName || email.split("@")[0],
      role: "member",
      passwordSalt: salt,
      passwordHash: hash,
      credits: 0,
      is_verified: true,
      is_active: true,
      is_suspended: false,
      created_at: now,
      last_active_at: now,
    };

    usersByEmail.set(email, user);
    usersById.set(id, user);
    analysesByUser.set(id, []);
    paymentsByUser.set(id, []);
    addNotification(
      id,
      "Welcome to the Vault",
      "Your account is active. Buy a Diamond package to unlock live AI slip analysis."
    );

    const token = await createSession(id);

    res.status(201).json({
      token,
      user: toPublicUser(user),
    });
  });

  // Login
  app.post("/api/auth/login", async (req: Request, res: Response) => {
    const body = req.body as { email?: unknown; password?: unknown };
    const email =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    // Server-side ADMIN_PASSWORD env var always takes precedence for the owner account
    const envAdmin = getEnvAdminConfig();
    if (envAdmin.configured && email === envAdmin.email) {
      if (!safeSecretEqual(password, envAdmin.password)) {
        res.status(401).json({ error: "Invalid email or password." });
        return;
      }
      const owner = await ensureEnvOwnerUser(envAdmin.email, envAdmin.password);
      const token = await createSession(owner.id);
      res.status(200).json({
        token,
        user: toPublicUser(owner),
      });
      return;
    }

    const user = usersByEmail.get(email);
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }

    user.last_active_at = new Date().toISOString();
    const token = await createSession(user.id);

    res.status(200).json({
      token,
      user: toPublicUser(user),
    });
  });

  // Logout
  app.post("/api/auth/logout", async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
      const tokenHash = hashSessionToken(authHeader.slice(7).trim());
      if (sessionsByHash.delete(tokenHash)) {
        await persistDatabase();
      }
    }
    res.status(200).json({ ok: true });
  });

  // Current member account payload
  app.get("/api/me", (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: "Not authenticated." });
      return;
    }

    res.status(200).json({
      user: toPublicUser(user),
      analyses: analysesByUser.get(user.id) ?? [],
      payments: paymentsByUser.get(user.id) ?? [],
      notifications: notificationsByUser.get(user.id) ?? [],
    });
  });

  // Mark notifications read
  app.post("/api/notifications/read-all", async (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: "Not authenticated." });
      return;
    }
    const list = notificationsByUser.get(user.id) ?? [];
    for (const item of list) {
      item.read = true;
    }
    await persistDatabase();
    res.status(200).json({ ok: true });
  });

  type AnalysisJob = {
    id: string;
    userId: string;
    clientRequestId: string | null;
    status: "processing" | "completed" | "failed";
    createdAt: number;
    result?: StoredAnalysis["result"];
    confidence?: number;
    creditsLeft?: number;
    analysis?: StoredAnalysis | null;
    error?: string;
  };

  const analysisJobs = new Map<string, AnalysisJob>();
  const analysisJobByUserNonce = new Map<string, string>();
  const ANALYSIS_JOB_TTL_MS = 10 * 60 * 1000;

  const pruneAnalysisJobs = () => {
    const cutoff = Date.now() - ANALYSIS_JOB_TTL_MS;
    for (const [jobId, job] of analysisJobs.entries()) {
      if (job.createdAt < cutoff) {
        analysisJobs.delete(jobId);
        if (job.clientRequestId) {
          analysisJobByUserNonce.delete(`${job.userId}:${job.clientRequestId}`);
        }
      }
    }
    if (analysisJobs.size > 400) {
      const oldestKey = analysisJobs.keys().next().value;
      if (oldestKey) {
        const old = analysisJobs.get(oldestKey);
        analysisJobs.delete(oldestKey);
        if (old?.clientRequestId) {
          analysisJobByUserNonce.delete(`${old.userId}:${old.clientRequestId}`);
        }
      }
    }
  };

  const formatGeminiSlipError = (err: unknown): { statusCode: number; message: string } => {
    const errorObj = err as { status?: number; code?: number; message?: string };
    const status = errorObj?.status ?? errorObj?.code;
    const message = String(errorObj?.message ?? "Analysis failed");
    if (status === 403 || status === 401 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
      return {
        statusCode: 403,
        message: "Gemini API key rejected. Verify GEMINI_API_KEY in Settings > Secrets.",
      };
    }
    if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(message)) {
      return {
        statusCode: 429,
        message: "Gemini API quota reached. Please wait a moment and try again.",
      };
    }
    console.error("[/api/analyze-slip] error:", status, message);
    return {
      statusCode: 500,
      message: "Could not complete slip analysis. Try again.",
    };
  };

  const executeSlipAnalysis = async (
    ai: GoogleGenAI,
    user: StoredUser,
    validated: { base64: string; mimeType: string }
  ): Promise<
    | {
        ok: true;
        result: StoredAnalysis["result"];
        confidence: number;
        creditsLeft: number;
        analysis: StoredAnalysis | null;
      }
    | { ok: false; statusCode: number; error: string }
  > => {
    const response = await generateWithRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            {
              inlineData: {
                data: validated.base64,
                mimeType: validated.mimeType,
              },
            },
            {
              text: "Read this SportyBet Instant Football / virtual sports screenshot. If at least 2 fixtures are clearly readable, return enough_games=true with your Top 2 highest-conviction picks (fixture, market, prediction, odds, confidence, reason) and overall confidence. Otherwise set enough_games=false and return an empty picks array.",
            },
          ],
        },
        config: {
          systemInstruction: SLIP_SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          responseSchema: slipResponseSchema,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      })
    );

    const rawText = response.text?.trim();
    if (!rawText) {
      return {
        ok: false,
        statusCode: 502,
        error: "AI engine returned an empty response. Upload a sharper screenshot.",
      };
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const parsed = JSON.parse(cleaned) as StoredAnalysis["result"];
    const picks = Array.isArray(parsed.picks) ? parsed.picks.slice(0, 2) : [];
    const enoughGames = Boolean(parsed.enough_games) && picks.length >= 2;
    const overallConfidence = enoughGames
      ? Math.max(50, Math.min(96, Math.round(Number(parsed.confidence) || 78)))
      : 0;

    const normalizedResult: StoredAnalysis["result"] = {
      enough_games: enoughGames,
      confidence: overallConfidence,
      picks: enoughGames ? picks : [],
    };

    let record: StoredAnalysis | null = null;
    if (enoughGames) {
      if (user.credits < 1) {
        return {
          ok: false,
          statusCode: 402,
          error: "Insufficient Diamonds. Buy Diamonds to continue.",
        };
      }
      user.credits = Math.max(0, user.credits - 1);
      record = {
        id: crypto.randomUUID(),
        userId: user.id,
        created_at: new Date().toISOString(),
        confidence: overallConfidence,
        result: normalizedResult,
      };
      const existing = analysesByUser.get(user.id) ?? [];
      existing.unshift(record);
      analysesByUser.set(user.id, existing.slice(0, 25));
      await persistAnalysisOutcome(user, record);
    }

    return {
      ok: true,
      result: normalizedResult,
      confidence: overallConfidence,
      creditsLeft: user.credits,
      analysis: record,
    };
  };

  // Start async AI Slip Analysis job (prevents reverse-proxy / Safari idle timeouts)
  app.post("/api/analyze-slip/start", (req: Request, res: Response) => {
    try {
      const user = getAuthenticatedUser(req);
      if (!user) {
        res.status(401).json({ error: "Sign in first to run AI slip analysis." });
        return;
      }

      pruneAnalysisJobs();

      const body = req.body as {
        base64?: unknown;
        mimeType?: unknown;
        clientRequestId?: unknown;
      };

      const clientRequestId =
        typeof body?.clientRequestId === "string" && body.clientRequestId.trim().length > 0
          ? body.clientRequestId.trim().slice(0, 80)
          : null;

      if (clientRequestId) {
        const existingJobId = analysisJobByUserNonce.get(`${user.id}:${clientRequestId}`);
        const existingJob = existingJobId ? analysisJobs.get(existingJobId) : undefined;
        if (existingJob) {
          if (existingJob.status === "completed") {
            res.status(200).json({
              jobId: existingJob.id,
              status: existingJob.status,
              result: existingJob.result,
              confidence: existingJob.confidence,
              creditsLeft: existingJob.creditsLeft,
              analysis: existingJob.analysis,
            });
            return;
          }
          res.status(202).json({
            jobId: existingJob.id,
            status: existingJob.status,
          });
          return;
        }
      }

      if (user.credits < 1) {
        res.status(402).json({ error: "Insufficient Diamonds. Buy Diamonds to continue." });
        return;
      }

      const validated = validateImagePayload(body?.base64, body?.mimeType);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error });
        return;
      }

      let ai: GoogleGenAI;
      try {
        ai = getGeminiClient();
      } catch {
        res.status(500).json({
          error: "GEMINI_API_KEY is not configured on the server.",
        });
        return;
      }

      const jobId = crypto.randomUUID();
      const job: AnalysisJob = {
        id: jobId,
        userId: user.id,
        clientRequestId,
        status: "processing",
        createdAt: Date.now(),
      };
      analysisJobs.set(jobId, job);
      if (clientRequestId) {
        analysisJobByUserNonce.set(`${user.id}:${clientRequestId}`, jobId);
      }

      void (async () => {
        try {
          const outcome = await executeSlipAnalysis(ai, user, validated);
          if (!outcome.ok) {
            job.status = "failed";
            job.error = outcome.error;
            return;
          }
          job.status = "completed";
          job.result = outcome.result;
          job.confidence = outcome.confidence;
          job.creditsLeft = outcome.creditsLeft;
          job.analysis = outcome.analysis;
        } catch (err) {
          const formatted = formatGeminiSlipError(err);
          job.status = "failed";
          job.error = formatted.message;
        }
      })();

      res.status(202).json({
        jobId,
        status: "processing",
      });
    } catch (err) {
      console.error("[/api/analyze-slip/start] unexpected error:", err);
      res.status(500).json({ error: "Could not start slip analysis. Try again." });
    }
  });

  // Poll async AI Slip Analysis status
  app.get("/api/analyze-slip/status/:jobId", (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: "Not authenticated." });
      return;
    }

    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    const jobId = String(req.params.jobId ?? "");
    const job = analysisJobs.get(jobId);
    if (!job || job.userId !== user.id) {
      res.status(404).json({ error: "Analysis session expired. Please submit again." });
      return;
    }

    if (job.status === "processing") {
      res.status(200).json({ status: "processing" });
      return;
    }

    if (job.status === "failed") {
      res.status(200).json({
        status: "failed",
        error: job.error ?? "Could not complete slip analysis. Try again.",
      });
      return;
    }

    res.status(200).json({
      status: "completed",
      result: job.result,
      confidence: job.confidence,
      creditsLeft: job.creditsLeft,
      analysis: job.analysis,
    });
  });

  // Authenticated AI Slip Analysis (Gemini Multimodal)
  app.post("/api/analyze-slip", async (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: "Sign in first to run AI slip analysis." });
      return;
    }
    if (user.credits < 1) {
      res.status(402).json({ error: "Insufficient Diamonds. Buy Diamonds to continue." });
      return;
    }

    const body = req.body as { base64?: unknown; mimeType?: unknown };
    const validated = validateImagePayload(body?.base64, body?.mimeType);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch {
      res.status(500).json({
        error: "GEMINI_API_KEY is not configured on the server.",
      });
      return;
    }

    try {
      const outcome = await executeSlipAnalysis(ai, user, validated);
      if (!outcome.ok) {
        res.status(outcome.statusCode).json({ error: outcome.error });
        return;
      }

      res.status(200).json({
        result: outcome.result,
        confidence: outcome.confidence,
        creditsLeft: outcome.creditsLeft,
        analysis: outcome.analysis,
      });
    } catch (err: unknown) {
      const formatted = formatGeminiSlipError(err);
      res.status(formatted.statusCode).json({ error: formatted.message });
    }
  });

  // Manual Diamond Package Deposit Submission (awaits admin approval)
  app.post("/api/payments", async (req: Request, res: Response) => {
    try {
      const user = getAuthenticatedUser(req);
      if (!user) {
        res.status(401).json({ error: "Sign in first to purchase Diamonds." });
        return;
      }

      const body = req.body as {
        planId?: unknown;
        country?: unknown;
        senderName?: unknown;
        senderAccount?: unknown;
        screenshotBase64?: unknown;
        screenshotMimeType?: unknown;
      };

      const plan = PLANS.find((p) => p.id === body?.planId);
      if (!plan) {
        res.status(400).json({ error: "Choose a valid Diamond package." });
        return;
      }

      const country = body?.country === "NG" ? "NG" : "GH";
      const senderName =
        typeof body?.senderName === "string"
          ? body.senderName.trim().slice(0, 100)
          : "";
      if (!senderName) {
        res.status(400).json({ error: "Enter the sender name." });
        return;
      }

      let screenshotUrl: string | null = null;
      if (
        typeof body?.screenshotBase64 === "string" &&
        body.screenshotBase64.trim().length > 0
      ) {
        const validatedProof = validateImagePayload(
          body.screenshotBase64,
          body.screenshotMimeType
        );
        if (!validatedProof.ok) {
          res.status(400).json({ error: validatedProof.error });
          return;
        }
        screenshotUrl = `data:${validatedProof.mimeType};base64,${validatedProof.base64}`;
      }

      const currency = country === "NG" ? "NGN" : "GHS";
      const amount =
        country === "NG"
          ? Math.round(plan.price * NIGERIA_MANUAL.fallbackRate)
          : plan.price;
      const txRef = `IV-${Date.now().toString(36).toUpperCase()}-${crypto
        .randomBytes(3)
        .toString("hex")
        .toUpperCase()}`;

      const payment: StoredPayment = {
        id: crypto.randomUUID(),
        userId: user.id,
        tx_ref: txRef,
        kind: `${plan.name} (${plan.credits} Diamonds)`,
        amount,
        currency,
        status: "pending",
        created_at: new Date().toISOString(),
        sender_name: senderName,
        credits_requested: plan.credits,
        provider: "manual",
        admin_note: null,
        screenshot_url: screenshotUrl,
        credited: false,
        confirmation_seen: false,
      };

      const list = paymentsByUser.get(user.id) ?? [];
      list.unshift(payment);
      paymentsByUser.set(user.id, list.slice(0, 25));
      paymentsById.set(payment.id, payment);

      addNotification(
        user.id,
        "Payment Submitted",
        `${plan.credits} Diamonds from the ${plan.name} package (Ref: ${txRef}) is awaiting admin approval.`
      );
      await persistDatabase();

      res.status(201).json({
        txRef,
        payment,
        creditsLeft: user.credits,
      });
    } catch (err) {
      console.error("[/api/payments] unexpected error:", err);
      res.status(500).json({ error: "Could not submit your payment. Try again." });
    }
  });

  // Acknowledge that user has viewed the Payment Confirmed popup
  app.post("/api/payments/:id/acknowledge", async (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: "Not authenticated." });
      return;
    }

    const payment = paymentsById.get(String(req.params.id ?? ""));
    if (!payment || payment.userId !== user.id) {
      res.status(404).json({ error: "Payment record not found." });
      return;
    }

    if (!payment.confirmation_seen) {
      payment.confirmation_seen = true;
      await persistDatabase();
    }

    res.status(200).json({ ok: true });
  });

  // =========================================================================
  // ADMIN & SUPER ADMIN AUTHENTICATION + CONSOLE API
  // =========================================================================

  // Check whether owner admin is already claimed or configured via env
  app.get("/api/admin/bootstrap-status", (_req: Request, res: Response) => {
    const envAdmin = getEnvAdminConfig();
    res.status(200).json({
      envConfigured: envAdmin.configured,
      ownerClaimed: envAdmin.configured || hasClaimedOwner(),
      suggestedEmail: envAdmin.email,
    });
  });

  // One-time first-run owner claim (locked once claimed or whenever ADMIN_PASSWORD is set)
  app.post("/api/admin/bootstrap", async (req: Request, res: Response) => {
    const envAdmin = getEnvAdminConfig();
    if (envAdmin.configured || hasClaimedOwner()) {
      res.status(409).json({
        error: "An owner admin account is already configured. Sign in with your admin credentials.",
      });
      return;
    }

    const body = req.body as {
      email?: unknown;
      password?: unknown;
      fullName?: unknown;
    };
    const email =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const fullName =
      typeof body?.fullName === "string"
        ? body.fullName.trim().slice(0, 100)
        : "Site Owner";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) {
      res.status(400).json({ error: "Enter a valid owner email address." });
      return;
    }
    if (password.length < 8 || password.length > 72) {
      res.status(400).json({ error: "Owner password must be between 8 and 72 characters." });
      return;
    }
    if (usersByEmail.has(email)) {
      res.status(409).json({ error: "That email is already registered as a member. Use a fresh owner email." });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const owner: StoredUser = {
      id,
      email,
      full_name: fullName || "Site Owner",
      role: "owner",
      passwordSalt: salt,
      passwordHash: hash,
      credits: 10,
      is_verified: true,
      is_active: true,
      is_suspended: false,
      created_at: now,
      last_active_at: now,
    };

    usersByEmail.set(email, owner);
    usersById.set(id, owner);
    analysesByUser.set(id, []);
    paymentsByUser.set(id, []);

    const token = await createSession(id);

    res.status(201).json({
      token,
      user: toPublicUser(owner),
    });
  });

  // Dedicated Admin / Owner Login
  app.post("/api/admin/login", async (req: Request, res: Response) => {
    const body = req.body as { email?: unknown; password?: unknown };
    const email =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    const envAdmin = getEnvAdminConfig();
    if (envAdmin.configured && email === envAdmin.email) {
      if (!safeSecretEqual(password, envAdmin.password)) {
        res.status(401).json({ error: "Invalid admin email or password." });
        return;
      }
      const owner = await ensureEnvOwnerUser(envAdmin.email, envAdmin.password);
      const token = await createSession(owner.id);
      res.status(200).json({ token, user: toPublicUser(owner) });
      return;
    }

    const user = usersByEmail.get(email);
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: "Invalid admin email or password." });
      return;
    }
    if (user.role !== "admin" && user.role !== "owner") {
      res.status(403).json({ error: "This account does not have administrator privileges." });
      return;
    }

    user.last_active_at = new Date().toISOString();
    const token = await createSession(user.id);
    res.status(200).json({ token, user: toPublicUser(user) });
  });

  // Admin Overview (members, payments, settings)
  app.get("/api/admin/overview", (req: Request, res: Response) => {
    const admin = requireAdminUser(req, res);
    if (!admin) return;

    const users = Array.from(usersById.values())
      .map(toPublicUser)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const payments = Array.from(paymentsById.values())
      .map((p) => ({
        ...p,
        user_email: usersById.get(p.userId)?.email ?? "",
      }))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    res.status(200).json({
      users,
      payments,
      settings: buildAdminSettingsPayload(),
    });
  });

  // Approve or Reject a Payment
  app.post("/api/admin/payments/:id/action", async (req: Request, res: Response) => {
    const admin = requireAdminUser(req, res);
    if (!admin) return;

    const payment = paymentsById.get(String(req.params.id ?? ""));
    if (!payment) {
      res.status(404).json({ error: "Payment record not found." });
      return;
    }

    const body = req.body as { action?: unknown; note?: unknown };
    const action = body?.action === "approve" ? "approve" : body?.action === "reject" ? "reject" : null;
    if (!action) {
      res.status(400).json({ error: "Action must be approve or reject." });
      return;
    }

    const note = typeof body?.note === "string" ? body.note.trim().slice(0, 200) : null;
    const member = usersById.get(payment.userId);

    if (action === "approve") {
      payment.status = "approved";
      payment.admin_note = note || "Manual payment approved";
      if (!payment.credited && member) {
        member.credits += Math.max(0, payment.credits_requested);
        payment.credited = true;
        payment.confirmation_seen = false;
        addNotification(
          member.id,
          "Payment Approved",
          `${payment.credits_requested} Diamonds credited for Ref ${payment.tx_ref}.`
        );
      }
    } else {
      payment.status = "rejected";
      payment.admin_note = note || "Screenshot rejected";
      if (member) {
        addNotification(
          member.id,
          "Payment Rejected",
          `Your payment Ref ${payment.tx_ref} was rejected. Contact admin on Telegram for assistance.`
        );
      }
    }

    await persistDatabase();
    res.status(200).json({ payment });
  });

  // Create Member (or Admin if caller is Owner)
  app.post("/api/admin/users", async (req: Request, res: Response) => {
    const admin = requireAdminUser(req, res);
    if (!admin) return;

    const body = req.body as {
      fullName?: unknown;
      email?: unknown;
      password?: unknown;
      role?: unknown;
      credits?: unknown;
    };

    const email =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const fullName =
      typeof body?.fullName === "string" ? body.fullName.trim().slice(0, 100) : "";
    const requestedRole: UserRole =
      body?.role === "admin" ? "admin" : "member";
    const credits = Math.max(0, Math.min(10000, Math.floor(Number(body?.credits) || 0)));

    if (requestedRole === "admin" && admin.role !== "owner") {
      res.status(403).json({ error: "Only the site owner can create Admin accounts." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) {
      res.status(400).json({ error: "Enter a valid email address." });
      return;
    }
    if (password.length < 6 || password.length > 72) {
      res.status(400).json({ error: "Password must be between 6 and 72 characters." });
      return;
    }
    if (usersByEmail.has(email)) {
      res.status(409).json({ error: "An account with that email already exists." });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const created: StoredUser = {
      id,
      email,
      full_name: fullName || email.split("@")[0],
      role: requestedRole,
      passwordSalt: salt,
      passwordHash: hash,
      credits,
      is_verified: true,
      is_active: true,
      is_suspended: false,
      created_at: now,
      last_active_at: now,
    };

    usersByEmail.set(email, created);
    usersById.set(id, created);
    analysesByUser.set(id, []);
    paymentsByUser.set(id, []);
    await persistDatabase();

    res.status(201).json({ user: toPublicUser(created) });
  });

  // Update Member (verify, active, suspended, diamonds, contact info, role/password for owner)
  app.patch("/api/admin/users/:id", async (req: Request, res: Response) => {
    const admin = requireAdminUser(req, res);
    if (!admin) return;

    const target = usersById.get(String(req.params.id ?? ""));
    if (!target) {
      res.status(404).json({ error: "Member not found." });
      return;
    }
    if (target.role === "owner" && admin.role !== "owner") {
      res.status(403).json({ error: "Only the owner can modify the owner account." });
      return;
    }

    const body = req.body as {
      full_name?: unknown;
      email?: unknown;
      is_verified?: unknown;
      is_active?: unknown;
      is_suspended?: unknown;
      creditsDelta?: unknown;
      credits?: unknown;
      role?: unknown;
      newPassword?: unknown;
    };

    if (typeof body.full_name === "string" && body.full_name.trim()) {
      target.full_name = body.full_name.trim().slice(0, 100);
    }

    if (typeof body.email === "string" && body.email.trim()) {
      const nextEmail = body.email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail) || nextEmail.length > 255) {
        res.status(400).json({ error: "Enter a valid email address." });
        return;
      }
      if (nextEmail !== target.email) {
        if (usersByEmail.has(nextEmail)) {
          res.status(409).json({ error: "Another member already uses that email." });
          return;
        }
        usersByEmail.delete(target.email);
        target.email = nextEmail;
        usersByEmail.set(nextEmail, target);
      }
    }

    if (typeof body.is_verified === "boolean") target.is_verified = body.is_verified;
    if (typeof body.is_active === "boolean") target.is_active = body.is_active;
    if (typeof body.is_suspended === "boolean") target.is_suspended = body.is_suspended;

    if (typeof body.creditsDelta === "number" && Number.isFinite(body.creditsDelta)) {
      const delta = Math.trunc(body.creditsDelta);
      target.credits = Math.max(0, Math.min(100000, target.credits + delta));
      if (delta !== 0) {
        addNotification(
          target.id,
          delta > 0 ? "Diamonds Added" : "Diamonds Adjusted",
          `${delta > 0 ? `+${delta}` : delta} Diamond${Math.abs(delta) === 1 ? "" : "s"} adjusted by admin.`
        );
      }
    } else if (typeof body.credits === "number" && Number.isFinite(body.credits)) {
      target.credits = Math.max(0, Math.min(100000, Math.trunc(body.credits)));
    }

    if (body.role !== undefined) {
      if (admin.role !== "owner") {
        res.status(403).json({ error: "Only the site owner can change member roles." });
        return;
      }
      if (target.role !== "owner" && (body.role === "member" || body.role === "admin")) {
        target.role = body.role;
      }
    }

    if (typeof body.newPassword === "string" && body.newPassword.length > 0) {
      if (admin.role !== "owner") {
        res.status(403).json({ error: "Only the site owner can reset member passwords." });
        return;
      }
      if (body.newPassword.length < 6 || body.newPassword.length > 72) {
        res.status(400).json({ error: "New password must be between 6 and 72 characters." });
        return;
      }
      const { salt, hash } = hashPassword(body.newPassword);
      target.passwordSalt = salt;
      target.passwordHash = hash;
    }

    await persistDatabase();
    res.status(200).json({ user: toPublicUser(target) });
  });

  // Update Site & Payment Settings
  app.put("/api/admin/settings", async (req: Request, res: Response) => {
    const admin = requireAdminUser(req, res);
    if (!admin) return;

    const body = req.body as {
      plans?: unknown;
      winTicker?: unknown;
      contactAdmin?: unknown;
      ghanaManual?: unknown;
      nigeriaManual?: unknown;
      shinobiPay?: unknown;
      registrationFee?: unknown;
    };

    // Owner-only sections
    if (body.shinobiPay !== undefined || body.registrationFee !== undefined) {
      if (!requireOwnerUser(req, res)) return;
    }

    if (Array.isArray(body.plans)) {
      for (const incoming of body.plans as Array<Record<string, unknown>>) {
        const existing = PLANS.find((p) => p.id === incoming.id);
        if (!existing) continue;
        if (typeof incoming.name === "string" && incoming.name.trim()) {
          existing.name = incoming.name.trim().slice(0, 60);
        }
        if (typeof incoming.price === "number" && Number.isFinite(incoming.price) && incoming.price >= 0) {
          existing.price = Math.round(incoming.price);
        }
        if (typeof incoming.credits === "number" && Number.isFinite(incoming.credits) && incoming.credits >= 1) {
          existing.credits = Math.round(incoming.credits);
        }
        if (typeof incoming.active === "boolean") existing.active = incoming.active;
        if (typeof incoming.is_popular === "boolean") existing.is_popular = incoming.is_popular;
      }
    }

    if (body.contactAdmin && typeof body.contactAdmin === "object") {
      const ca = body.contactAdmin as Record<string, unknown>;
      if (typeof ca.label === "string") {
        CONTACT_ADMIN.label = ca.label.trim().slice(0, 80) || "Contact Admin on Telegram";
      }
      if (typeof ca.url === "string" && ca.url.trim()) {
        if (!isSafeHttpUrl(ca.url.trim())) {
          res.status(400).json({ error: "Telegram link must start with https:// or http://." });
          return;
        }
        CONTACT_ADMIN.url = ca.url.trim().slice(0, 300);
      }
      if (typeof ca.enabled === "boolean") CONTACT_ADMIN.enabled = ca.enabled;
    }

    if (body.winTicker && typeof body.winTicker === "object") {
      const wt = body.winTicker as Record<string, unknown>;
      if (typeof wt.enabled === "boolean") WIN_TICKER.enabled = wt.enabled;
      if (typeof wt.speed === "number" && wt.speed >= 6 && wt.speed <= 120) {
        WIN_TICKER.speed = wt.speed;
      }
      if (typeof wt.fontSize === "number" && wt.fontSize >= 10 && wt.fontSize <= 24) {
        WIN_TICKER.fontSize = wt.fontSize;
      }
      if (typeof wt.letterSpacing === "number" && wt.letterSpacing >= 0 && wt.letterSpacing <= 0.5) {
        WIN_TICKER.letterSpacing = wt.letterSpacing;
      }
      if (Array.isArray(wt.items) && wt.items.length > 0 && wt.items.length <= 20) {
        const cleaned = (wt.items as Array<Record<string, unknown>>)
          .map((item) => ({
            match: String(item.match ?? "").trim().slice(0, 40),
            status: String(item.status ?? "Won").trim().slice(0, 20),
            currency: String(item.currency ?? "GHS").trim().slice(0, 8),
            amount: String(item.amount ?? "0.00").trim().slice(0, 20),
          }))
          .filter((item) => item.match.length > 0);
        if (cleaned.length > 0) {
          WIN_TICKER.items = cleaned;
        }
      }
    }

    if (body.ghanaManual && typeof body.ghanaManual === "object") {
      const gm = body.ghanaManual as Record<string, unknown>;
      if (gm.network === "MTN" || gm.network === "Telecel") GHANA_MANUAL.network = gm.network;
      if (typeof gm.ctaLabel === "string") GHANA_MANUAL.ctaLabel = gm.ctaLabel.trim().slice(0, 100);
      if (typeof gm.accountName === "string") GHANA_MANUAL.accountName = gm.accountName.trim().slice(0, 100);
      if (typeof gm.accountNumber === "string") GHANA_MANUAL.accountNumber = gm.accountNumber.trim().slice(0, 40);
      if (typeof gm.instructions === "string") GHANA_MANUAL.instructions = gm.instructions.trim().slice(0, 400);
    }

    if (body.nigeriaManual && typeof body.nigeriaManual === "object") {
      const nm = body.nigeriaManual as Record<string, unknown>;
      if (typeof nm.ctaLabel === "string") NIGERIA_MANUAL.ctaLabel = nm.ctaLabel.trim().slice(0, 100);
      if (typeof nm.bankName === "string") NIGERIA_MANUAL.bankName = nm.bankName.trim().slice(0, 100);
      if (typeof nm.accountName === "string") NIGERIA_MANUAL.accountName = nm.accountName.trim().slice(0, 100);
      if (typeof nm.accountNumber === "string") NIGERIA_MANUAL.accountNumber = nm.accountNumber.trim().slice(0, 40);
      if (typeof nm.fallbackRate === "number" && nm.fallbackRate >= 1 && nm.fallbackRate <= 10000) {
        NIGERIA_MANUAL.fallbackRate = nm.fallbackRate;
      }
      if (typeof nm.instructions === "string") NIGERIA_MANUAL.instructions = nm.instructions.trim().slice(0, 400);
    }

    if (body.shinobiPay && typeof body.shinobiPay === "object") {
      const sp = body.shinobiPay as Record<string, unknown>;
      if (typeof sp.enabled === "boolean") SHINOBI_PAY_STATE.enabled = sp.enabled;
      if (typeof sp.liveSecretKey === "string" && sp.liveSecretKey.trim()) {
        SHINOBI_PAY_STATE.liveSecretKey = sp.liveSecretKey.trim();
      }
      if (typeof sp.webhookSecret === "string" && sp.webhookSecret.trim()) {
        SHINOBI_PAY_STATE.webhookSecret = sp.webhookSecret.trim();
      }
    }

    if (body.registrationFee && typeof body.registrationFee === "object") {
      const rf = body.registrationFee as Record<string, unknown>;
      if (typeof rf.enabled === "boolean") REGISTRATION_FEE_STATE.enabled = rf.enabled;
      if (typeof rf.amountGhs === "number" && Number.isFinite(rf.amountGhs) && rf.amountGhs >= 0) {
        REGISTRATION_FEE_STATE.amountGhs = Math.round(rf.amountGhs);
      }
    }

    await persistDatabase();
    res.status(200).json({ settings: buildAdminSettingsPayload() });
  });

  // Clean error handler for oversized payloads or invalid JSON
  app.use(
    (
      err: Error & { type?: string; status?: number },
      _req: Request,
      res: Response,
      next: NextFunction
    ) => {
      if (err?.type === "entity.too.large" || err?.status === 413) {
        res.status(413).json({ error: "Uploaded screenshot is too large." });
        return;
      }
      if (err instanceof SyntaxError && err?.status === 400) {
        res.status(400).json({ error: "Malformed JSON request." });
        return;
      }
      next(err);
    }
  );

  const httpServer = http.createServer(app);

  // Mount Vite middleware in dev, or serve dist/ in prod
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const hmrDisabled = process.env.DISABLE_HMR === "true";
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: !hmrDisabled,
        ws: { server: httpServer },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(
        express.static(distPath, {
          setHeaders: (res, filePath) => {
            if (filePath.endsWith(".html")) {
              res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
            }
          },
        })
      );
      app.get("*", (_req: Request, res: Response) => {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Instant Virtuals server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
