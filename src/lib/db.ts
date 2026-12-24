import fs from "fs";
import path from "path";
import crypto from "crypto";
import { neon, NeonQueryFunction } from "@neondatabase/serverless";

export interface Outlet {
  id: string;
  name: string;
  cards: string[];
  round: number;
  lat?: number;
  lng?: number;
}

export interface Person {
  name: string;
  phone: string;
}

export interface Play {
  id: string;
  outlet: string;
  visitor: string;
  round: number;
  slot: number;
  prize: string;
  code: string;
  at: number;
  claimed?: number;
  void?: boolean;
  redeemedAt?: number;
  billNumber?: string;
  billAmount?: number;
}

export interface AdminAccount {
  email: string;
  password: string;
}

export interface Database {
  outlets: Outlet[];
  people: Record<string, Person>;
  plays: Play[];
  admins?: AdminAccount[];
}

const DATA_FILE = path.join(process.cwd(), "data.json");
const TMP_FILE = path.join(process.cwd(), "data.tmp");

export function getEnvVar(name: string): string | undefined {
  const cfCtx = (globalThis as Record<symbol, unknown>)[
    Symbol.for("__cloudflare-context__")
  ] as { env?: Record<string, string | undefined> } | undefined;
  return process.env[name] || cfCtx?.env?.[name];
}

let schemaReady = false;

async function ensureSchema(sql: NeonQueryFunction<false, false>) {
  if (schemaReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS outlets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      cards JSONB NOT NULL DEFAULT '[]'::jsonb,
      round INTEGER NOT NULL DEFAULT 0,
      lat DOUBLE PRECISION,
      lng DOUBLE PRECISION
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS people (
      visitor TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS plays (
      id TEXT PRIMARY KEY,
      outlet TEXT NOT NULL,
      visitor TEXT NOT NULL,
      round INTEGER NOT NULL,
      slot INTEGER NOT NULL,
      prize TEXT NOT NULL,
      code TEXT NOT NULL,
      at BIGINT NOT NULL,
      claimed BIGINT,
      void BOOLEAN DEFAULT FALSE,
      redeemed_at BIGINT,
      bill_number TEXT,
      bill_amount DOUBLE PRECISION
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS admins (
      email TEXT PRIMARY KEY,
      password TEXT NOT NULL
    )
  `;
  await sql`
    INSERT INTO admins (email, password)
    VALUES ('manager@example.com', '123456')
    ON CONFLICT (email) DO NOTHING
  `;
  schemaReady = true;
}

export async function readDb(): Promise<Database> {
  const dbUrl = getEnvVar("DATABASE_URL");
  if (!dbUrl) {
    if (!fs.existsSync(DATA_FILE)) {
      return { outlets: [], people: {}, plays: [] };
    }
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    return JSON.parse(raw) as Database;
  }

  const sql = neon(dbUrl);
  await ensureSchema(sql);

  let outletRows = (await sql`SELECT id, name, cards, round, lat, lng FROM outlets`) as {
    id: string;
    name: string;
    cards: string[];
    round: number;
    lat: number | null;
    lng: number | null;
  }[];

  // Seed default outlet if database is brand new
  if (outletRows.length === 0) {
    await sql`
      INSERT INTO outlets (id, name, cards, round)
      VALUES (
        '200b8f368b55b1ae',
        'sayajigunj',
        ${JSON.stringify(["10% off", "20% off", "50% off"])}::jsonb,
        1
      )
      ON CONFLICT (id) DO NOTHING
    `;
    outletRows = (await sql`SELECT id, name, cards, round, lat, lng FROM outlets`) as typeof outletRows;
  }

  const peopleRows = (await sql`SELECT visitor, name, phone FROM people`) as {
    visitor: string;
    name: string;
    phone: string;
  }[];

  const playRows = (await sql`
    SELECT id, outlet, visitor, round, slot, prize, code, at, claimed, void, redeemed_at, bill_number, bill_amount
    FROM plays
  `) as {
    id: string;
    outlet: string;
    visitor: string;
    round: number;
    slot: number;
    prize: string;
    code: string;
    at: string | number;
    claimed: string | number | null;
    void: boolean | null;
    redeemed_at: string | number | null;
    bill_number: string | null;
    bill_amount: number | null;
  }[];

  const outlets: Outlet[] = outletRows.map((o) => ({
    id: o.id,
    name: o.name,
    cards: Array.isArray(o.cards) ? o.cards : [],
    round: Number(o.round),
    ...(o.lat !== null && o.lat !== undefined ? { lat: Number(o.lat) } : {}),
    ...(o.lng !== null && o.lng !== undefined ? { lng: Number(o.lng) } : {}),
  }));

  const people: Record<string, Person> = {};
  for (const p of peopleRows) {
    people[p.visitor] = { name: p.name, phone: p.phone };
  }

  const plays: Play[] = playRows.map((p) => ({
    id: p.id,
    outlet: p.outlet,
    visitor: p.visitor,
    round: Number(p.round),
    slot: Number(p.slot),
    prize: p.prize,
    code: p.code,
    at: Number(p.at),
    ...(p.claimed !== null && p.claimed !== undefined ? { claimed: Number(p.claimed) } : {}),
    ...(p.void ? { void: true } : {}),
    ...(p.redeemed_at !== null && p.redeemed_at !== undefined
      ? { redeemedAt: Number(p.redeemed_at) }
      : {}),
    ...(p.bill_number ? { billNumber: p.bill_number } : {}),
    ...(p.bill_amount !== null && p.bill_amount !== undefined
      ? { billAmount: Number(p.bill_amount) }
      : {}),
  }));

  return { outlets, people, plays };
}

export async function saveDb(db: Database): Promise<void> {
  const dbUrl = getEnvVar("DATABASE_URL");
  if (!dbUrl) {
    fs.writeFileSync(TMP_FILE, JSON.stringify(db));
    fs.renameSync(TMP_FILE, DATA_FILE);
    return;
  }

  const sql = neon(dbUrl);
  await ensureSchema(sql);

  for (const o of db.outlets) {
    await sql`
      INSERT INTO outlets (id, name, cards, round, lat, lng)
      VALUES (
        ${o.id},
        ${o.name},
        ${JSON.stringify(o.cards)}::jsonb,
        ${o.round},
        ${o.lat ?? null},
        ${o.lng ?? null}
      )
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        cards = EXCLUDED.cards,
        round = EXCLUDED.round,
        lat = EXCLUDED.lat,
        lng = EXCLUDED.lng
    `;
  }

  for (const [visitor, person] of Object.entries(db.people)) {
    await sql`
      INSERT INTO people (visitor, name, phone)
      VALUES (${visitor}, ${person.name}, ${person.phone})
      ON CONFLICT (visitor) DO UPDATE SET
        name = EXCLUDED.name,
        phone = EXCLUDED.phone
    `;
  }

  for (const p of db.plays) {
    await sql`
      INSERT INTO plays (id, outlet, visitor, round, slot, prize, code, at, claimed, void, redeemed_at, bill_number, bill_amount)
      VALUES (
        ${p.id},
        ${p.outlet},
        ${p.visitor},
        ${p.round},
        ${p.slot},
        ${p.prize},
        ${p.code},
        ${p.at},
        ${p.claimed ?? null},
        ${p.void ?? false},
        ${p.redeemedAt ?? null},
        ${p.billNumber ?? null},
        ${p.billAmount ?? null}
      )
      ON CONFLICT (id) DO UPDATE SET
        claimed = EXCLUDED.claimed,
        void = EXCLUDED.void,
        redeemed_at = EXCLUDED.redeemed_at,
        bill_number = EXCLUDED.bill_number,
        bill_amount = EXCLUDED.bill_amount
    `;
  }
}

export function genId(): string {
  return crypto.randomBytes(8).toString("hex");
}

export function istDateString(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
}

export function formatCode(code: string): string {
  const clean = code.replace(/\s+/g, "").toUpperCase();
  if (clean.length === 6) {
    return `${clean.slice(0, 3)} ${clean.slice(3)}`;
  }
  return clean;
}

export async function verifyAdmin(req: Request): Promise<boolean> {
  const pass = (req.headers.get("x-pass") || "").trim();
  const email = (req.headers.get("x-email") || "").trim().toLowerCase();
  if (!pass) return false;

  const dbUrl = getEnvVar("DATABASE_URL");
  if (dbUrl) {
    const sql = neon(dbUrl);
    await ensureSchema(sql);
    const rows = (email
      ? await sql`SELECT email FROM admins WHERE LOWER(email) = ${email} AND password = ${pass} LIMIT 1`
      : await sql`SELECT email FROM admins WHERE password = ${pass} LIMIT 1`) as {
      email: string;
    }[];
    return rows.length > 0;
  }

  // Local data.json fallback
  const envPass = getEnvVar("ADMIN_PASSWORD");
  if (envPass && pass === envPass) return true;
  const db = await readDb();
  const admins = db.admins?.length
    ? db.admins
    : [{ email: "manager@example.com", password: "123456" }];
  return admins.some(
    (a) => (!email || a.email.toLowerCase() === email) && a.password === pass
  );
}

export function distanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
