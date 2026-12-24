"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import { Camera, Upload } from "lucide-react";
import { motion } from "framer-motion";
import { MahavirLogo } from "@/components/MahavirLogo";
import { GoldButton } from "@/components/GoldButton";

function extractOutletId(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    const o = url.searchParams.get("o");
    if (o) return o;
  } catch {
    // not a full URL; check query-like or raw ID
    const match = text.match(/[?&]o=([^&\s]+)/);
    if (match?.[1]) return decodeURIComponent(match[1]);
  }
  if (/^[a-zA-Z0-9_-]{8,64}$/.test(text)) {
    return text;
  }
  return null;
}

export default function CameraScanPage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const redirectedRef = useRef(false);

  const [status, setStatus] = useState<"starting" | "scanning" | "error">(
    "starting"
  );
  const [errorMsg, setErrorMsg] = useState("");

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const handleDecoded = useCallback(
    (rawValue: string) => {
      if (redirectedRef.current) return;
      const outletId = extractOutletId(rawValue);
      if (!outletId) {
        setErrorMsg("This QR code is not a valid Mahavir shop QR");
        return;
      }
      redirectedRef.current = true;
      stopCamera();
      router.push(`/scan?o=${encodeURIComponent(outletId)}`);
    },
    [router, stopCamera]
  );

  const startCamera = useCallback(async () => {
    stopCamera();
    setErrorMsg("");
    setStatus("starting");

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setStatus("error");
      setErrorMsg(
        "Live camera requires HTTPS or localhost. Use 'Take QR photo' below."
      );
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("error");
      setErrorMsg("Camera is not available. Use 'Take QR photo' below.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();
      setStatus("scanning");

      const tick = () => {
        if (redirectedRef.current) return;
        const v = videoRef.current;
        const c = canvasRef.current;
        if (v && c && v.readyState === v.HAVE_ENOUGH_DATA) {
          c.width = v.videoWidth;
          c.height = v.videoHeight;
          const ctx = c.getContext("2d", { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(v, 0, 0, c.width, c.height);
            const img = ctx.getImageData(0, 0, c.width, c.height);
            const code = jsQR(img.data, img.width, img.height, {
              inversionAttempts: "dontInvert",
            });
            if (code?.data) {
              handleDecoded(code.data);
              return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setStatus("error");
      setErrorMsg(
        "Could not open camera. Allow camera permission or take a QR photo below."
      );
    }
  }, [handleDecoded, stopCamera]);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg("");

    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement("canvas");
      const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const data = ctx.getImageData(0, 0, c.width, c.height);
        const code = jsQR(data.data, data.width, data.height);
        if (code?.data) {
          handleDecoded(code.data);
        } else {
          setErrorMsg("No QR code found in that photo. Please try again.");
        }
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <main className="flex-1 flex flex-col items-center px-6 pt-10 pb-10">
      <MahavirLogo />

      <h1 className="mt-5 text-[30px] font-medium tracking-tight text-[#231712] text-center">
        Scan shop QR
      </h1>
      <p className="mt-1 text-[15px] text-[#786759] text-center">
        Point your camera at the shop QR code
      </p>

      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35 }}
        className="w-full mt-6 card-surface rounded-[26px] p-3"
      >
        <div className="relative w-full aspect-square rounded-[18px] overflow-hidden bg-[#231712] flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full h-full object-cover"
          />
          <canvas ref={canvasRef} className="hidden" />

          {/* Gold viewfinder frame */}
          {status === "scanning" && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="w-[64%] aspect-square rounded-[20px] border-2 border-[#EAD080] shadow-[0_0_0_9999px_rgba(35,23,18,0.35)]" />
            </div>
          )}

          {status === "starting" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white/90 gap-3">
              <Camera className="w-8 h-8 opacity-80" />
              <span className="text-[14px]">Opening camera...</span>
            </div>
          )}

          {status === "error" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-white/90 gap-3">
              <Camera className="w-9 h-9 text-[#EAD080]" />
              <p className="text-[14px] leading-relaxed">{errorMsg}</p>
            </div>
          )}
        </div>
      </motion.div>

      {errorMsg && status !== "error" && (
        <p className="mt-4 text-[14px] font-medium text-[#BD1F13] text-center">
          {errorMsg}
        </p>
      )}

      <div className="w-full mt-6 flex flex-col gap-3">
        {status === "error" && (
          <GoldButton onClick={startCamera}>Retry camera</GoldButton>
        )}

        <label className="w-full h-[52px] rounded-[26px] bg-white border border-[#E6DCC8] text-[#231712] font-medium text-[15px] flex items-center justify-center gap-2 shadow-[0_2px_10px_rgba(72,50,28,0.04)] cursor-pointer">
          <Upload className="w-4 h-4 text-[#8D6818]" />
          Take QR photo
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handlePhotoUpload}
            className="hidden"
          />
        </label>
      </div>
    </main>
  );
}
