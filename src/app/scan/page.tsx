"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Lock, MapPin, X } from "lucide-react";
import confetti from "canvas-confetti";
import { MahavirLogo } from "@/components/MahavirLogo";
import { GoldButton } from "@/components/GoldButton";
import { ScratchCard } from "@/components/ScratchCard";
import { ConfettiCard } from "@/components/ConfettiCard";

interface ScanViewData {
  outletId: string;
  outlet: string;
  requiresLocation?: boolean;
  locationOk?: boolean;
  distance?: number | null;
  known: boolean;
  name: string | null;
  play: {
    prize: string;
    code: string;
    claimed: boolean;
    redeemed: boolean;
  } | null;
  stats: {
    total: number;
    scratched: number;
    remaining: number;
    slots: boolean[];
  };
}

function formatDisplayCode(code: string) {
  const clean = code.replace(/\s+/g, "").toUpperCase();
  return clean.length === 6 ? `${clean.slice(0, 3)} ${clean.slice(3)}` : clean;
}

function getOrCreateVisitor(): string {
  if (typeof window === "undefined") return "";
  let v = localStorage.getItem("mv");
  if (!v || v.length < 16) {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    v = Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem("mv", v);
  }
  return v;
}

function ScanContent() {
  const searchParams = useSearchParams();
  const outletId = searchParams.get("o") || "";

  const [visitor, setVisitor] = useState("");
  const [data, setData] = useState<ScanViewData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [checkingLoc, setCheckingLoc] = useState(false);
  const [saving, setSaving] = useState(false);

  const [showOffersLeft, setShowOffersLeft] = useState(false);
  const [scratchDone, setScratchDone] = useState(false);
  const [unlockSheetOpen, setUnlockSheetOpen] = useState(false);

  const [nameInput, setNameInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");

  const callApi = useCallback(
    async (action: string, extra?: Record<string, unknown>) => {
      const v = visitor || getOrCreateVisitor();
      const res = await fetch(`/api/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outlet: outletId, visitor: v, ...extra }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Something went wrong");
      return json as ScanViewData;
    },
    [outletId, visitor]
  );

  const verifyShopLocation = useCallback(
    async (targetOutletName?: string) => {
      setCheckingLoc(true);
      setError("");
      try {
        const coords = await new Promise<{ lat: number; lng: number }>(
          (resolve, reject) => {
            if (typeof window !== "undefined" && !window.isSecureContext) {
              reject(new Error("Location check requires HTTPS or localhost"));
              return;
            }
            if (!navigator.geolocation) {
              reject(new Error("Location is not supported on this device"));
              return;
            }
            navigator.geolocation.getCurrentPosition(
              (pos) =>
                resolve({
                  lat: pos.coords.latitude,
                  lng: pos.coords.longitude,
                }),
              (err) =>
                reject(
                  new Error(
                    err.code === 1
                      ? `Please allow location access at ${targetOutletName || "the"} shop to continue`
                      : `Could not get your location at ${targetOutletName || "the"} shop. Try again.`
                  )
                ),
              { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 }
            );
          }
        );
        const next = await callApi("state", coords);
        setData(next);
        if (next.requiresLocation && !next.locationOk && next.distance !== null && next.distance !== undefined) {
          setError(
            `You are ${next.distance}m away. Visit ${next.outlet} shop (within 200m) to scratch.`
          );
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not verify location");
      } finally {
        setCheckingLoc(false);
      }
    },
    [callApi]
  );

  useEffect(() => {
    const v = getOrCreateVisitor();
    setVisitor(v);
    if (!outletId) {
      setError("Scan a shop QR code first");
      setLoading(false);
      return;
    }
    fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outlet: outletId, visitor: v }),
    })
      .then(async (r) => {
        const j = (await r.json()) as ScanViewData & { error?: string };
        if (!r.ok) throw new Error(j.error || "Invalid QR code");
        setData(j);
        if (j.play) {
          setScratchDone(true);
          if (!j.play.claimed) {
            setUnlockSheetOpen(true);
          }
        } else if (j.requiresLocation && !j.locationOk) {
          verifyShopLocation(j.outlet);
        }
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outletId]);

  const handleStartScratch = async (): Promise<string | null> => {
    try {
      setError("");
      let coords: { lat: number; lng: number } | undefined;
      if (data?.requiresLocation) {
        coords = await new Promise<{ lat: number; lng: number }>(
          (resolve, reject) => {
            if (typeof window !== "undefined" && !window.isSecureContext) {
              reject(
                new Error(
                  "Location check requires HTTPS or localhost"
                )
              );
              return;
            }
            if (!navigator.geolocation) {
              reject(new Error("Location is not supported on this device"));
              return;
            }
            navigator.geolocation.getCurrentPosition(
              (pos) =>
                resolve({
                  lat: pos.coords.latitude,
                  lng: pos.coords.longitude,
                }),
              (err) =>
                reject(
                  new Error(
                    err.code === 1
                      ? `Please allow location access at ${data.outlet} shop to scratch`
                      : `Could not get your location at ${data.outlet} shop. Try again.`
                  )
                ),
              { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 }
            );
          }
        );
      }
      const next = await callApi("scratch", coords);
      setData(next);
      return next.play?.prize || "Prize";
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not scratch");
      return null;
    }
  };

  // Poll live status so customer sees "Used" right after staff clicks Verify
  useEffect(() => {
    if (!data?.play?.claimed || data.play.redeemed || !outletId || !visitor) {
      return;
    }
    const id = setInterval(() => {
      callApi("state")
        .then((next) => setData(next))
        .catch(() => {});
    }, 5000);
    return () => clearInterval(id);
  }, [data?.play?.claimed, data?.play?.redeemed, outletId, visitor, callApi]);

  const handleScratchComplete = () => {
    setScratchDone(true);
    setUnlockSheetOpen(true);
  };

  const handleSaveClaim = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError("");
    setSaving(true);
    try {
      const next = await callApi("claim", {
        name: nameInput,
        phone: phoneInput,
      });
      setData(next);
      setUnlockSheetOpen(false);
      try {
        confetti({
          particleCount: 45,
          spread: 60,
          origin: { y: 0.5 },
          colors: ["#D8B256", "#DA3120", "#1976D2"],
        });
      } catch {
        // ignore
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to unlock");
    } finally {
      setSaving(false);
    }
  };

  const screen: "scratch" | "reward" | "offers" = useMemo(() => {
    if (showOffersLeft) return "offers";
    if (!data?.play || !scratchDone) return "scratch";
    return "reward";
  }, [data, scratchDone, showOffersLeft]);

  const firstName = useMemo(() => {
    const raw = data?.name || nameInput || "";
    const trimmed = raw.trim().split(/\s+/)[0];
    return trimmed || "Lucky Winner";
  }, [data?.name, nameInput]);

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6">
        <MahavirLogo />
        <div className="mt-8 w-8 h-8 border-[3px] border-[#D7B054]/30 border-t-[#D7B054] rounded-full animate-spin" />
      </div>
    );
  }

  if (!data && error) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        <MahavirLogo />
        <div className="mt-8 card-surface rounded-[22px] p-6 w-full">
          <h2 className="text-[20px] font-medium text-[#231712]">
            {outletId ? "Oops!" : "Scan Shop QR"}
          </h2>
          <p className="mt-2 text-[15px] text-[#786759]">{error}</p>
          <Link
            href="/camera"
            className="mt-5 w-full h-[50px] rounded-[25px] gold-gradient gold-btn-shadow text-[#231712] font-medium text-[15px] flex items-center justify-center"
          >
            Open Camera &amp; Scan QR
          </Link>
        </div>
      </div>
    );
  }

  // Location Gate: when outlet requires 200m check and hasn't matched yet
  if (data && data.requiresLocation && !data.locationOk && !data.play) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        <MahavirLogo />
        <div className="mt-8 card-surface rounded-[24px] p-6 w-full">
          <div className="w-12 h-12 rounded-full bg-[#FBF7EC] border border-[#E6DCC8] flex items-center justify-center mx-auto mb-3">
            <MapPin className="w-6 h-6 text-[#8D6818]" />
          </div>
          <h1 className="text-[22px] font-medium text-[#231712] capitalize">
            {data.outlet} shop
          </h1>
          <p className="mt-2 text-[14px] text-[#786759] leading-relaxed">
            {checkingLoc
              ? "Checking your location..."
              : error ||
                "Confirm you are at the shop (within 200m) to open your scratch card."}
          </p>
          <div className="mt-5">
            <GoldButton
              loading={checkingLoc}
              onClick={() => verifyShopLocation(data.outlet)}
            >
              Verify my location
            </GoldButton>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 flex flex-col px-6 pt-10 pb-10 relative">
      <AnimatePresence mode="wait">
        {/* PAGE 1: SCRATCH CARD */}
        {screen === "scratch" && data && (
          <motion.div
            key="scratch"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.28 }}
            className="flex-1 flex flex-col items-center"
          >
            <MahavirLogo />

            <h1 className="mt-5 text-[32px] font-medium tracking-tight text-[#231712] text-center">
              Win a free treat
            </h1>
            <p className="mt-1 text-[16px] font-medium text-[#786759] text-center capitalize">
              {data.outlet} shop
            </p>

            <div className="w-full mt-6">
              <ScratchCard
                prize={data.play?.prize}
                onStartScratch={handleStartScratch}
                onComplete={handleScratchComplete}
              />
            </div>

            {error && (
              <p className="mt-4 text-[14px] font-medium text-[#BD1F13] text-center">
                {error}
              </p>
            )}

            <p className="mt-6 text-[14px] font-medium text-[#786759]">
              1 card per day
            </p>

            <button
              type="button"
              onClick={() => setShowOffersLeft(true)}
              className="mt-3 text-[13px] font-medium text-[#8D6818] hover:underline cursor-pointer"
            >
              View offers left ({data.stats.remaining})
            </button>
          </motion.div>
        )}

        {/* PAGE 3: REWARD CODE (LOCKED UNTIL CLAIMED, OR UNLOCKED) */}
        {screen === "reward" && data?.play && (
          <motion.div
            key="reward"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="flex-1 flex flex-col items-center"
          >
            <MahavirLogo />

            <div className="w-full mt-5">
              <ConfettiCard firstName={firstName} prize={data.play.prize} />
            </div>

            {/* Coupon Code Card — Locked or Unlocked */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15, duration: 0.3 }}
              className="w-full mt-5 card-surface rounded-[22px] py-6 px-5 text-center"
            >
              {data.play.claimed ? (
                <>
                  <p className="text-[15px] font-medium text-[#786759]">
                    Show this code to staff
                  </p>
                  <motion.p
                    initial={{ scale: 0.88, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    className="mt-2 text-[34px] font-medium tracking-[0.04em] text-[#231712] leading-none"
                  >
                    {formatDisplayCode(data.play.code)}
                  </motion.p>
                  <p className="mt-2.5 text-[14px] font-medium text-[#8D6818]">
                    {data.play.redeemed ? "Already used" : "Use it today"}
                  </p>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setUnlockSheetOpen(true)}
                  className="w-full flex flex-col items-center cursor-pointer"
                >
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBF7EC] border border-[#E6DCC8] text-[#8D6818] text-[12px] font-medium mb-2.5">
                    <Lock className="w-3.5 h-3.5" />
                    LOCKED
                  </div>
                  <p className="text-[32px] font-medium tracking-[0.14em] text-[#231712]/25 blur-[4px] select-none leading-none">
                    MH4 7K2
                  </p>
                  <p className="mt-3 text-[14px] font-medium text-[#8D6818]">
                    Enter name &amp; number to unlock
                  </p>
                </button>
              )}
            </motion.div>

            <div className="w-full mt-6">
              {data.play.claimed ? (
                <GoldButton onClick={() => setShowOffersLeft(true)}>
                  Done
                </GoldButton>
              ) : (
                <GoldButton onClick={() => setUnlockSheetOpen(true)}>
                  Unlock code
                </GoldButton>
              )}
            </div>
          </motion.div>
        )}

        {/* PAGE 4: OFFERS LEFT */}
        {screen === "offers" && data && (
          <motion.div
            key="offers"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="flex-1 flex flex-col items-center"
          >
            <MahavirLogo compact />

            <h1 className="mt-4 text-[30px] font-medium tracking-tight text-[#231712]">
              Offers left
            </h1>

            <div className="w-full grid grid-cols-2 gap-3.5 mt-5">
              <div className="gold-foil rounded-[16px] py-5 px-3 text-center shadow-[0_6px_18px_rgba(198,154,56,0.18)]">
                <div className="text-[38px] font-medium text-[#231712] leading-none">
                  {data.stats.remaining}
                </div>
                <div className="mt-1.5 text-[14px] font-medium text-[#3A2A1A]">
                  Not scratched
                </div>
              </div>

              <div className="red-gradient rounded-[16px] py-5 px-3 text-center text-white shadow-[0_6px_18px_rgba(186,30,18,0.2)]">
                <div className="text-[38px] font-medium leading-none">
                  {data.stats.scratched}
                </div>
                <div className="mt-1.5 text-[14px] font-medium text-white/95">
                  Scratched
                </div>
              </div>
            </div>

            <div className="w-full grid grid-cols-2 gap-3 mt-4">
              {[
                ...data.stats.slots.filter((taken) => taken),
                ...data.stats.slots.filter((taken) => !taken),
              ].map((taken, idx) =>
                taken ? (
                  <motion.div
                    key={`taken-${idx}`}
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: Math.min(idx * 0.03, 0.3) }}
                    className="red-gradient rounded-[14px] py-3.5 px-3 text-center text-white border-[1.5px] border-dashed border-white/60 flex flex-col items-center justify-center"
                  >
                    <Check className="w-5 h-5 stroke-[2.8] mb-0.5" />
                    <span className="text-[13px] font-medium">Scratched</span>
                  </motion.div>
                ) : (
                  <motion.button
                    key={`open-${idx}`}
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setShowOffersLeft(false)}
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: Math.min(idx * 0.03, 0.3) }}
                    className="gold-foil rounded-[14px] py-3.5 px-3 text-center text-[#231712] border-[1.5px] border-dashed border-[#8D6818]/40 flex flex-col items-center justify-center cursor-pointer"
                  >
                    <span className="text-[20px] font-medium leading-none mb-1">
                      ?
                    </span>
                    <span className="text-[13px] font-medium">
                      Scratch me
                    </span>
                  </motion.button>
                )
              )}
            </div>

            <p className="mt-5 text-[14px] font-medium text-[#786759]">
              {data.stats.total} cards at this shop
            </p>

            <div className="w-full mt-5">
              <GoldButton onClick={() => setShowOffersLeft(false)}>
                {data.play ? "Back to my reward" : "Back to scratch card"}
              </GoldButton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Popup Sheet to Unlock Coupon Code */}
      <AnimatePresence>
        {unlockSheetOpen && data?.play && !data.play.claimed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-end justify-center"
            onClick={() => setUnlockSheetOpen(false)}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[430px] bg-[#FBF7EC] rounded-t-[28px] px-6 pt-4 pb-8 shadow-[0_-12px_40px_rgba(35,23,18,0.18)] border-t border-[#EAE1D0]"
            >
              {/* Drag handle */}
              <div className="w-10 h-1 bg-[#D6CBB6] rounded-full mx-auto mb-4" />

              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-[22px] font-medium text-[#231712] tracking-tight">
                    Unlock your code
                  </h2>
                  <p className="text-[14px] text-[#786759] mt-0.5">
                    Enter your name and phone number to reveal it
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUnlockSheetOpen(false)}
                  className="p-1.5 rounded-full hover:bg-[#EFE7D6] cursor-pointer"
                >
                  <X className="w-5 h-5 text-[#786759]" />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSaveClaim();
                }}
                className="flex flex-col gap-4"
              >
                <div>
                  <label className="block text-[13px] font-medium text-[#786759] mb-1.5 pl-1">
                    Your name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Priya Shah"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full h-[52px] rounded-[16px] bg-white border border-[#E6DCC8] px-4 text-[16px] font-medium text-[#231712] placeholder:text-[#B9AD9E] shadow-[0_2px_10px_rgba(72,50,28,0.03)] focus:outline-none focus:border-[#D7B054]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#786759] mb-1.5 pl-1">
                    Phone number
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    placeholder="98765 43210"
                    maxLength={15}
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="w-full h-[52px] rounded-[16px] bg-white border border-[#E6DCC8] px-4 text-[16px] font-medium text-[#231712] placeholder:text-[#B9AD9E] shadow-[0_2px_10px_rgba(72,50,28,0.03)] focus:outline-none focus:border-[#D7B054]"
                  />
                </div>

                {error && (
                  <p className="text-[13px] font-medium text-[#BD1F13] text-center">
                    {error}
                  </p>
                )}

                <div className="mt-1">
                  <GoldButton
                    type="button"
                    loading={saving}
                    onClick={() => handleSaveClaim()}
                  >
                    Unlock code
                  </GoldButton>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

export default function ScanPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center min-h-dvh">
          <div className="w-8 h-8 border-[3px] border-[#D7B054]/30 border-t-[#D7B054] rounded-full animate-spin" />
        </div>
      }
    >
      <ScanContent />
    </Suspense>
  );
}
