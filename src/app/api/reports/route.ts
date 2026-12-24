import { NextResponse } from "next/server";
import { checkAdminHeader, istDateString, readDb } from "@/lib/db";

export async function GET(req: Request) {
  if (!checkAdminHeader(req)) {
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }

  const url = new URL(req.url);
  const toParam = url.searchParams.get("to") || istDateString(Date.now());
  const fromDate = new Date(toParam + "T00:00:00");
  const defaultFrom = new Date(fromDate);
  defaultFrom.setDate(defaultFrom.getDate() - 6);
  const fromParam =
    url.searchParams.get("from") || defaultFrom.toISOString().slice(0, 10);

  const start = new Date(fromParam + "T00:00:00");
  const end = new Date(toParam + "T00:00:00");

  const db = await readDb();
  const countsByDate = new Map<string, number>();

  for (const p of db.plays) {
    if (p.void) continue;
    const d = istDateString(p.at);
    countsByDate.set(d, (countsByDate.get(d) || 0) + 1);
  }

  const days: { date: string; label: string; count: number }[] = [];
  const weekdayLetters = ["S", "M", "T", "W", "T", "F", "S"];
  const cursor = new Date(start);
  let guard = 0;

  while (cursor <= end && guard < 31) {
    const iso = cursor.toISOString().slice(0, 10);
    days.push({
      date: iso,
      label: weekdayLetters[cursor.getDay()],
      count: countsByDate.get(iso) || 0,
    });
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }

  return NextResponse.json({ from: fromParam, to: toParam, days });
}
