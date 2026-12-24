"use client";

import { useEffect } from "react";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";

interface ConfettiCardProps {
  firstName: string;
  prize: string;
}

const CONFETTI_PIECES = [
  { x: "22%", y: "14%", color: "#1976D2", rot: -25, delay: 0.1 },
  { x: "28%", y: "20%", color: "#E5C158", rot: 18, delay: 0.2 },
  { x: "38%", y: "16%", color: "#E5C158", rot: -12, delay: 0.15 },
  { x: "55%", y: "12%", color: "#1976D2", rot: 22, delay: 0.25 },
  { x: "86%", y: "22%", color: "#E5C158", rot: -15, delay: 0.12 },
  { x: "18%", y: "74%", color: "#1976D2", rot: -32, delay: 0.18 },
  { x: "24%", y: "86%", color: "#E5C158", rot: 24, delay: 0.22 },
  { x: "42%", y: "78%", color: "#EF5350", rot: -20, delay: 0.16 },
  { x: "56%", y: "82%", color: "#1976D2", rot: 15, delay: 0.28 },
  { x: "68%", y: "84%", color: "#E5C158", rot: -35, delay: 0.14 },
  { x: "82%", y: "76%", color: "#EF5350", rot: 28, delay: 0.2 },
];

export function ConfettiCard({ firstName, prize }: ConfettiCardProps) {
  useEffect(() => {
    try {
      confetti({
        particleCount: 55,
        spread: 65,
        origin: { y: 0.35 },
        colors: ["#D8B256", "#DA3120", "#1976D2", "#F5E1A4"],
      });
    } catch {
      // ignore if canvas-confetti is unavailable
    }
  }, []);

  // Split "10% off" -> "10%" + "OFF" like Page 3 mockup
  const percentMatch = prize.match(/^(\d+%)\s*(.+)$/i);
  const bigLine = percentMatch ? percentMatch[1] : prize;
  const subLine = percentMatch ? percentMatch[2].toUpperCase() : null;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      className="w-full p-[5px] rounded-[24px] gold-gradient shadow-[0_14px_34px_rgba(186,30,18,0.16)]"
    >
      <div className="relative w-full min-h-[208px] rounded-[19px] red-gradient overflow-hidden flex flex-col items-center justify-center px-6 py-7 text-center text-white">
        {/* Decorative floating confetti rectangles matching Page 3 */}
        {CONFETTI_PIECES.map((c, idx) => (
          <motion.span
            key={idx}
            initial={{ opacity: 0, y: -12, scale: 0.6 }}
            animate={{
              opacity: [0.85, 1, 0.85],
              y: [0, -4, 0],
              rotate: [c.rot, c.rot + 8, c.rot],
            }}
            transition={{
              duration: 3.2,
              repeat: Infinity,
              delay: c.delay,
              ease: "easeInOut",
            }}
            style={{ left: c.x, top: c.y, backgroundColor: c.color }}
            className="pointer-events-none absolute w-3.5 h-2 rounded-[1px]"
          />
        ))}

        <p className="relative z-10 text-[17px] font-normal text-white/95 mb-1">
          {firstName}, you won
        </p>

        {subLine ? (
          <>
            <h2 className="relative z-10 text-[62px] font-medium leading-none tracking-tight mt-1">
              {bigLine}
            </h2>
            <p className="relative z-10 text-[24px] font-medium tracking-[0.06em] mt-1.5">
              {subLine}
            </p>
          </>
        ) : (
          <h2 className="relative z-10 text-[34px] font-medium leading-tight tracking-tight mt-1">
            {bigLine}
          </h2>
        )}
      </div>
    </motion.div>
  );
}
