import { NextRequest, NextResponse } from "next/server";
import {
  distanceMeters,
  genId,
  istDateString,
  readDb,
  saveDb,
  Outlet,
  Play,
  Database,
} from "@/lib/db";

function buildView(
  db: Database,
  o: Outlet,
  p: Play | undefined,
  v: string,
  locationOk = true,
  distance?: number
) {
  const takenSlots = new Set(
    db.plays
      .filter((x) => x.outlet === o.id && x.round === o.round && !x.void)
      .map((x) => x.slot)
  );
  const total = o.cards.length;
  const scratched = takenSlots.size;
  const slots = o.cards.map((_, idx) => takenSlots.has(idx));

  return {
    outletId: o.id,
    outlet: o.name,
    requiresLocation: typeof o.lat === "number" && typeof o.lng === "number",
    locationOk,
    distance: distance ?? null,
    known: !!db.people[v],
    name: db.people[v]?.name ?? null,
    play: p
      ? {
        prize: p.prize,
        code: p.code,
        claimed: !!p.claimed,
        redeemed: !!p.redeemedAt,
      }
      : null,
    stats: {
      total,
      scratched,
      remaining: Math.max(0, total - scratched),
      slots,
    },
  };
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ action: string }> }
) {
  const { action } = await context.params;
  if (!["state", "scratch", "claim"].includes(action)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const db = await readDb();
  const outletId = String(body.outlet || "");
  const visitor = String(body.visitor || "");
  const o = db.outlets.find((x) => x.id === outletId);

  if (!o || visitor.length < 16) {
    return NextResponse.json(
      { error: "This QR code is not valid" },
      { status: 400 }
    );
  }

  const todayStr = istDateString(Date.now());
  let p = db.plays.find(
    (x) =>
      x.outlet === o.id &&
      x.visitor === visitor &&
      !x.void &&
      istDateString(x.at) === todayStr
  );

  const markClaimed = async () => {
    if (p) {
      p.claimed = Date.now();
      await saveDb(db);
    }
  };

  if (action === "scratch" && !p) {
    if (typeof o.lat === "number" && typeof o.lng === "number") {
      const userLat = Number(body.lat);
      const userLng = Number(body.lng);
      if (
        body.lat === undefined ||
        body.lng === undefined ||
        !Number.isFinite(userLat) ||
        !Number.isFinite(userLng)
      ) {
        return NextResponse.json(
          { error: `Allow location access at ${o.name} shop to scratch` },
          { status: 400 }
        );
      }
      const dist = Math.round(distanceMeters(userLat, userLng, o.lat, o.lng));
      if (dist > 200) {
        return NextResponse.json(
          {
            error: `You are ${dist}m away. Visit ${o.name} shop (within 200m) to scratch.`,
          },
          { status: 400 }
        );
      }
    }

    const taken = new Set(
      db.plays
        .filter((x) => x.outlet === o.id && x.round === o.round && !x.void)
        .map((x) => x.slot)
    );
    const slot = o.cards.findIndex((_, i) => !taken.has(i));
    if (slot < 0) {
      return NextResponse.json(
        { error: "All cards are finished. Please try again later." },
        { status: 400 }
      );
    }
    p = {
      id: genId(),
      outlet: o.id,
      visitor,
      round: o.round,
      slot,
      prize: o.cards[slot],
      code: genId().slice(0, 6).toUpperCase(),
      at: Date.now(),
    };
    db.plays.push(p);
    if (db.people[visitor]) {
      await markClaimed();
    } else {
      await saveDb(db);
    }
  }

  if (action === "claim") {
    const name = String(body.name || "").trim().slice(0, 60);
    let phone = String(body.phone || "").replace(/\D/g, "");
    if (phone.length === 12 && phone.startsWith("91")) {
      phone = phone.slice(2);
    } else if (phone.length === 11 && phone.startsWith("0")) {
      phone = phone.slice(1);
    }

    if (!p) {
      return NextResponse.json(
        { error: "Scratch the card first" },
        { status: 400 }
      );
    }
    if (!name || !/^\d{10}$/.test(phone)) {
      return NextResponse.json(
        { error: "Enter your name and a 10-digit mobile number" },
        { status: 400 }
      );
    }
    const dup = db.plays.some(
      (x) =>
        x.outlet === o.id &&
        x.claimed &&
        !x.void &&
        x.visitor !== visitor &&
        istDateString(x.at) === todayStr &&
        db.people[x.visitor]?.phone === phone
    );
    if (dup) {
      p.void = true;
      await saveDb(db);
      return NextResponse.json(
        { error: "This number already used a card here today" },
        { status: 400 }
      );
    }
    db.people[visitor] = { name, phone };
    await markClaimed();
  }

  let locationOk = !(typeof o.lat === "number" && typeof o.lng === "number");
  let distance: number | undefined;
  if (typeof o.lat === "number" && typeof o.lng === "number") {
    const userLat = Number(body.lat);
    const userLng = Number(body.lng);
    if (
      body.lat !== undefined &&
      body.lng !== undefined &&
      Number.isFinite(userLat) &&
      Number.isFinite(userLng)
    ) {
      distance = Math.round(distanceMeters(userLat, userLng, o.lat, o.lng));
      locationOk = distance <= 200;
    }
  }

  return NextResponse.json(buildView(db, o, p, visitor, locationOk, distance));
}
