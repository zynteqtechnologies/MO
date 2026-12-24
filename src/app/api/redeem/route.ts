import { NextResponse } from "next/server";
import { readDb, saveDb, verifyAdmin } from "@/lib/db";

export async function GET(req: Request) {
  if (!(await verifyAdmin(req))) {
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }

  const url = new URL(req.url);
  const rawQuery = (url.searchParams.get("q") || "").trim();
  const cleanQuery = rawQuery.replace(/\s+/g, "").toUpperCase();
  if (!cleanQuery) {
    return NextResponse.json({ match: null });
  }

  const db = await readDb();
  const outletMap = new Map(db.outlets.map((o) => [o.id, o.name]));

  const sorted = db.plays
    .filter((p) => p.claimed && !p.void)
    .sort((a, b) => (b.claimed || 0) - (a.claimed || 0));

  const found = sorted.find((p) => {
    const codeMatch = p.code.replace(/\s+/g, "").toUpperCase() === cleanQuery;
    const phone = db.people[p.visitor]?.phone || "";
    const phoneMatch = phone === cleanQuery || phone.endsWith(cleanQuery);
    return codeMatch || (cleanQuery.length >= 6 && phoneMatch);
  });

  if (!found) {
    return NextResponse.json({ match: null });
  }

  const person = db.people[found.visitor];
  return NextResponse.json({
    match: {
      id: found.id,
      code: found.code,
      prize: found.prize,
      outletName: outletMap.get(found.outlet) || "Unknown",
      name: person?.name || "Guest",
      phone: person?.phone || "",
      claimed: found.claimed,
      redeemedAt: found.redeemedAt || null,
      billNumber: found.billNumber || "",
      billAmount: found.billAmount ?? null,
    },
  });
}

export async function POST(req: Request) {
  if (!(await verifyAdmin(req))) {
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const playId = String(body.playId || "");
  const billNumber = String(body.billNumber || "").trim();
  const billAmount = Number(body.billAmount || 0);

  const db = await readDb();
  const play = db.plays.find((p) => p.id === playId && !p.void);
  if (!play) {
    return NextResponse.json({ error: "Reward not found" }, { status: 404 });
  }

  play.redeemedAt = Date.now();
  if (billNumber) play.billNumber = billNumber;
  if (!Number.isNaN(billAmount) && billAmount > 0) play.billAmount = billAmount;
  await saveDb(db);

  return NextResponse.json({ ok: true, redeemedAt: play.redeemedAt });
}
