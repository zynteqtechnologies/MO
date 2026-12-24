import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const outletId = id.replace(/\.png$/i, "");
  const origin =
    process.env.BASE_URL ||
    `${req.nextUrl.protocol}//${req.nextUrl.host}`;
  const target = `${origin}/scan?o=${encodeURIComponent(outletId)}`;

  const buffer = await QRCode.toBuffer(target, { width: 800, margin: 2 });
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store",
    },
  });
}
