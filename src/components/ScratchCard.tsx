"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";

interface ScratchCardProps {
  prize?: string;
  onStartScratch: () => Promise<string | null>;
  onComplete: () => void;
}

function fireShowerBlast() {
  try {
    const colors = ["#D8B256", "#F3DC96", "#DA3120", "#1976D2", "#FFFFFF"];
    confetti({
      particleCount: 90,
      spread: 80,
      startVelocity: 42,
      origin: { y: 0.45 },
      colors,
    });
    setTimeout(() => {
      confetti({
        particleCount: 55,
        angle: 60,
        spread: 60,
        origin: { x: 0.05, y: 0.55 },
        colors,
      });
      confetti({
        particleCount: 55,
        angle: 120,
        spread: 60,
        origin: { x: 0.95, y: 0.55 },
        colors,
      });
    }, 180);
  } catch {
    // ignore if canvas-confetti is unavailable
  }
}

export function ScratchCard({
  prize,
  onStartScratch,
  onComplete,
}: ScratchCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const requestedRef = useRef(false);
  const completedRef = useRef(false);
  const strokesRef = useRef(0);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const paint = () => {
      if (strokesRef.current > 0 || completedRef.current) return;
      const w = 680;
      const h = 540;
      canvas.width = w;
      canvas.height = h;

      // Metallic gold foil background
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#DFBC64");
      grad.addColorStop(0.38, "#F2DC96");
      grad.addColorStop(0.72, "#D6AF52");
      grad.addColorStop(1, "#C59836");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle metallic diagonal sheen
      const sheen = ctx.createLinearGradient(0, h, w, 0);
      sheen.addColorStop(0, "rgba(255,255,255,0)");
      sheen.addColorStop(0.45, "rgba(255,255,255,0.18)");
      sheen.addColorStop(0.55, "rgba(255,255,255,0.24)");
      sheen.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, w, h);

      // Clean, inviting text on the taller scratch card (Plus Jakarta Sans 500 & 400)
      ctx.fillStyle = "#231712";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "500 40px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText("Scratch & Win", w / 2, h / 2 - 22);

      ctx.fillStyle = "#4A3828";
      ctx.font = "400 24px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText("Scratch and win great offers", w / 2, h / 2 + 26);
    };

    paint();
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(paint);
    }
  }, []);

  const scratchAt = async (clientX: number, clientY: number) => {
    if (completedRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!requestedRef.current) {
      requestedRef.current = true;
      const result = await onStartScratch();
      if (!result) {
        requestedRef.current = false;
        isDrawingRef.current = false;
        return;
      }
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) * canvas.width) / rect.width;
    const y = ((clientY - rect.top) * canvas.height) / rect.height;

    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 48, 0, Math.PI * 2);
    ctx.fill();

    strokesRef.current += 1;

    if (strokesRef.current % 6 === 0 && !completedRef.current) {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let cleared = 0;
      const step = 16;
      let total = 0;
      for (let i = 3; i < data.length; i += 4 * step) {
        total += 1;
        if (data[i] < 128) cleared += 1;
      }
      if (cleared / total > 0.34) {
        completedRef.current = true;
        setRevealed(true);
        fireShowerBlast();
        setTimeout(() => {
          onComplete();
        }, 650);
      }
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="w-full rounded-[28px] bg-white p-[12px] border border-[#EAE1D0] shadow-[0_12px_34px_rgba(72,50,28,0.09)]"
    >
      <div className="relative w-full aspect-[1.24/1] min-h-[265px] rounded-[20px] overflow-hidden select-none">
        {/* Underlying prize preview */}
        <div className="absolute inset-0 p-[4px] rounded-[20px] gold-gradient">
          <div className="w-full h-full rounded-[16px] red-gradient flex flex-col items-center justify-center text-white px-5 text-center">
            <span className="text-[15px] font-normal opacity-90 mb-1">
              You won
            </span>
            <span className="text-[36px] font-medium leading-tight tracking-tight">
              {prize || "Mystery Treat"}
            </span>
          </div>
        </div>

        {/* Scratchable gold foil canvas */}
        <motion.canvas
          ref={canvasRef}
          animate={{ opacity: revealed ? 0 : 1 }}
          transition={{ duration: 0.45 }}
          onPointerDown={(e) => {
            isDrawingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            scratchAt(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!isDrawingRef.current && e.buttons === 0) return;
            scratchAt(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            isDrawingRef.current = false;
          }}
          onPointerCancel={() => {
            isDrawingRef.current = false;
          }}
          className="absolute inset-0 w-full h-full touch-none cursor-grab active:cursor-grabbing rounded-[20px]"
        />
      </div>
    </motion.div>
  );
}
