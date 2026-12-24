import fs from "fs";
import path from "path";
import crypto from "crypto";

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

export interface Database {
  outlets: Outlet[];
  people: Record<string, Person>;
  plays: Play[];
}

const DATA_FILE = path.join(process.cwd(), "data.json");
const TMP_FILE = path.join(process.cwd(), "data.tmp");

export function readDb(): Database {
  if (!fs.existsSync(DATA_FILE)) {
    return { outlets: [], people: {}, plays: [] };
  }
  const raw = fs.readFileSync(DATA_FILE, "utf8");
  return JSON.parse(raw) as Database;
}

export function saveDb(db: Database): void {
  fs.writeFileSync(TMP_FILE, JSON.stringify(db));
  fs.renameSync(TMP_FILE, DATA_FILE);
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

export function getAdminPassword(): string | undefined {
  const cfCtx = (globalThis as Record<symbol, unknown>)[
    Symbol.for("__cloudflare-context__")
  ] as { env?: Record<string, string | undefined> } | undefined;
  return process.env.ADMIN_PASSWORD || cfCtx?.env?.ADMIN_PASSWORD;
}

export function checkAdminHeader(req: Request): boolean {
  const pass = getAdminPassword();
  if (!pass) return false;
  return req.headers.get("x-pass") === pass;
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
