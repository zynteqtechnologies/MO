import { NextResponse } from "next/server";
import { checkAdminHeader, getAdminPassword, istDateString, readDb } from "@/lib/db";

export async function GET(req: Request) {
  if (!getAdminPassword()) {
    return NextResponse.json(
      { error: "ADMIN_PASSWORD is not configured on the server" },
      { status: 500 }
    );
  }
  if (!checkAdminHeader(req)) {
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }

  const db = await readDb();
  const outletMap = new Map(db.outlets.map((o) => [o.id, o]));
  const todayStr = istDateString(Date.now());

  const outlets = db.outlets.map((o) => ({
    ...o,
    used: db.plays.filter(
      (p) => p.outlet === o.id && p.round === o.round && !p.void
    ).length,
  }));

  // Count total claimed plays per phone (or visitor)
  const phoneVisitCounts = new Map<string, number>();
  for (const p of db.plays) {
    if (!p.claimed || p.void) continue;
    const key = db.people[p.visitor]?.phone || p.visitor;
    phoneVisitCounts.set(key, (phoneVisitCounts.get(key) || 0) + 1);
  }

  const validClaims = db.plays
    .filter((p) => p.claimed && !p.void)
    .sort((a, b) => (b.claimed || 0) - (a.claimed || 0));

  const claims = validClaims.slice(0, 200).map((p) => {
    const person = db.people[p.visitor];
    const key = person?.phone || p.visitor;
    return {
      ...p,
      name: person?.name || "Guest",
      phone: person?.phone || "",
      outletName: outletMap.get(p.outlet)?.name || "Unknown",
      visitCount: phoneVisitCounts.get(key) || 1,
    };
  });

  // Today stats
  const todayPlays = db.plays.filter(
    (p) => !p.void && istDateString(p.at) === todayStr
  );
  const todayClaimed = todayPlays.filter((p) => p.claimed);
  const todayUsed = todayClaimed.filter((p) => p.redeemedAt).length;
  const todayNotUsed = todayClaimed.length - todayUsed;
  const todayReturning = todayClaimed.filter((p) => {
    const key = db.people[p.visitor]?.phone || p.visitor;
    return (phoneVisitCounts.get(key) || 1) > 1;
  });

  const returningList = todayReturning.slice(0, 20).map((p) => {
    const person = db.people[p.visitor];
    return {
      id: p.id,
      name: person?.name || "Guest",
      phone: person?.phone || "",
      prize: p.prize,
      code: p.code,
      outletName: outletMap.get(p.outlet)?.name || "",
      redeemedAt: p.redeemedAt || null,
    };
  });

  // Customers aggregated by phone
  const customerMap = new Map<
    string,
    {
      phone: string;
      name: string;
      lastOutlet: string;
      visits: number;
      lastVisitAt: number;
    }
  >();

  for (const p of validClaims) {
    const person = db.people[p.visitor];
    if (!person?.phone) continue;
    const existing = customerMap.get(person.phone);
    const outletName = outletMap.get(p.outlet)?.name || "";
    if (!existing) {
      customerMap.set(person.phone, {
        phone: person.phone,
        name: person.name,
        lastOutlet: outletName,
        visits: 1,
        lastVisitAt: p.claimed || p.at,
      });
    } else {
      existing.visits += 1;
      if ((p.claimed || p.at) > existing.lastVisitAt) {
        existing.lastVisitAt = p.claimed || p.at;
        existing.lastOutlet = outletName;
        existing.name = person.name;
      }
    }
  }

  const customers = Array.from(customerMap.values()).sort(
    (a, b) => b.visits - a.visits || b.lastVisitAt - a.lastVisitAt
  );

  return NextResponse.json({
    outlets,
    claims,
    today: {
      scratched: todayPlays.length,
      used: todayUsed,
      notUsed: todayNotUsed,
      cameAgain: todayReturning.length,
      returningList,
    },
    customers,
  });
}
