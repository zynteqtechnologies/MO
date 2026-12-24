import { NextResponse } from "next/server";
import { checkAdminHeader, genId, readDb, saveDb } from "@/lib/db";

export async function GET() {
  const db = await readDb();
  return NextResponse.json({
    outlets: db.outlets.map((o) => ({ id: o.id, name: o.name })),
  });
}

export async function POST(req: Request) {
  if (!checkAdminHeader(req)) {
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const name = String(body.name || "").trim();
  if (!name) {
    return NextResponse.json({ error: "Enter outlet name" }, { status: 400 });
  }

  const lat = Number(body.lat);
  const lng = Number(body.lng);
  const hasCoords =
    body.lat !== undefined &&
    body.lng !== undefined &&
    body.lat !== "" &&
    body.lng !== "" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng);

  const db = await readDb();
  const outlet = {
    id: genId(),
    name,
    cards: [],
    round: 0,
    ...(hasCoords ? { lat, lng } : {}),
  };
  db.outlets.push(outlet);
  await saveDb(db);

  return NextResponse.json({ outlet });
}
