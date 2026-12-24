import { NextRequest, NextResponse } from "next/server";
import { checkAdminHeader, readDb, saveDb } from "@/lib/db";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!checkAdminHeader(req)) {
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));

  const db = await readDb();
  const o = db.outlets.find((x) => x.id === id);
  if (!o) {
    return NextResponse.json({ error: "Shop not found" }, { status: 404 });
  }

  // Optional location update only
  if (body.lat !== undefined && body.lng !== undefined && !body.cards) {
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
    }
    o.lat = lat;
    o.lng = lng;
    await saveDb(db);
    return NextResponse.json({ outlet: o });
  }

  const cards = Array.isArray(body.cards)
    ? body.cards.map((c: unknown) => String(c || "").trim())
    : [];

  if (!cards.length || cards.some((c: string) => !c)) {
    return NextResponse.json({ error: "Fill every card" }, { status: 400 });
  }

  o.cards = cards;
  o.round += 1;
  await saveDb(db);

  return NextResponse.json({ outlet: o });
}
