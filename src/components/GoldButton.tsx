"use client";

import { motion, HTMLMotionProps } from "framer-motion";
import { ReactNode } from "react";

interface GoldButtonProps extends HTMLMotionProps<"button"> {
  children: ReactNode;
  loading?: boolean;
}

export function GoldButton({
  children,
  loading = false,
  className = "",
  disabled,
  ...props
}: GoldButtonProps) {
  return (
    <motion.button
      whileHover={{ scale: disabled || loading ? 1 : 1.01 }}
      whileTap={{ scale: disabled || loading ? 1 : 0.975 }}
      transition={{ type: "spring", stiffness: 420, damping: 28 }}
      disabled={disabled || loading}
      className={`relative overflow-hidden w-full h-[54px] rounded-[27px] gold-gradient gold-btn-shadow text-[#231712] font-medium text-[16px] tracking-[-0.01em] flex items-center justify-center cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${className}`}
      {...props}
    >
      <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[27px]">
        <span className="animate-shimmer absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
      </span>
      <span className="relative z-10 flex items-center justify-center gap-2">
        {loading ? (
          <span className="w-5 h-5 border-2 border-[#231712]/30 border-t-[#231712] rounded-full animate-spin" />
        ) : (
          children
        )}
      </span>
    </motion.button>
  );
}
