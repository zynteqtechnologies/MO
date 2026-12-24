import Link from "next/link";
import { readDb } from "@/lib/db";
import { MahavirLogo } from "@/components/MahavirLogo";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const db = await readDb();
  const firstOutlet = db.outlets[0];

  return (
    <main className="flex-1 flex flex-col items-center justify-center px-6 py-12 text-center">
      <MahavirLogo />

      <h1 className="mt-6 text-[30px] font-medium tracking-tight text-[#231712]">
        Mahavir Ice Cream
      </h1>
      <p className="mt-1.5 text-[15px] text-[#786759]">
        Scratch &amp; Win Rewards
      </p>

      <div className="w-full mt-8 flex flex-col gap-3.5">
        <Link
          href="/camera"
          className="w-full h-[54px] rounded-[27px] gold-gradient gold-btn-shadow text-[#231712] font-medium text-[16px] flex items-center justify-center"
        >
          Open Camera &amp; Scan QR
        </Link>

        {firstOutlet && (
          <Link
            href={`/scan?o=${encodeURIComponent(firstOutlet.id)}`}
            className="w-full h-[50px] rounded-[25px] bg-white border border-[#E6DCC8] text-[#231712] font-medium text-[15px] flex items-center justify-center shadow-[0_2px_10px_rgba(72,50,28,0.04)] capitalize"
          >
            Test {firstOutlet.name} Scratch Card
          </Link>
        )}

        <Link
          href="/admin"
          className="w-full h-[50px] rounded-[25px] bg-white border border-[#E6DCC8] text-[#786759] font-medium text-[15px] flex items-center justify-center shadow-[0_2px_10px_rgba(72,50,28,0.04)]"
        >
          Manager &amp; Staff Portal
        </Link>
      </div>
    </main>
  );
}
