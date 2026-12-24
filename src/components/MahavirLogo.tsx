"use client";

import { motion } from "framer-motion";

interface MahavirLogoProps {
  compact?: boolean;
}

export function MahavirLogo({ compact = false }: MahavirLogoProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className="flex flex-col items-center select-none"
    >
      <div className={compact ? "w-[104px] h-[54px]" : "w-[126px] h-[66px]"}>
        <svg
          viewBox="0 0 220 116"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-[0_2px_6px_rgba(200,50,30,0.14)]"
        >
          {/* Registered trademark badge */}
          <circle cx="196" cy="20" r="8.5" fill="#E6321E" />
          <text
            x="196"
            y="23.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10.5"
            fontWeight="500"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            R
          </text>

          {/* Tilted oval emblem */}
          <g transform="rotate(-6 105 60)">
            {/* Outer red ring */}
            <ellipse
              cx="105"
              cy="60"
              rx="86"
              ry="43"
              fill="#FFFFFF"
              stroke="#E6321E"
              strokeWidth="4.5"
            />
            {/* Sky blue ring */}
            <ellipse
              cx="105"
              cy="60"
              rx="81"
              ry="38.5"
              fill="#6EB4E0"
            />
            {/* White inner separator */}
            <ellipse
              cx="105"
              cy="60"
              rx="74"
              ry="32.5"
              fill="#FFFFFF"
            />
            {/* Center vibrant red oval */}
            <ellipse
              cx="105"
              cy="60"
              rx="71"
              ry="30"
              fill="#E6321E"
            />

            {/* SINCE 1975 curved text along top-right */}
            <defs>
              <path
                id="sinceArc"
                d="M 118 25 A 76 34 0 0 1 174 44"
              />
            </defs>
            <text
              fill="#FFFFFF"
              fontSize="7.5"
              fontWeight="500"
              letterSpacing="0.8"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              <textPath href="#sinceArc" startOffset="12%">
                SINCE 1975
              </textPath>
            </text>

            {/* MAHAVIR */}
            <text
              x="105"
              y="62"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="26"
              fontWeight="500"
              letterSpacing="0.4"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              MAHAVIR
            </text>

            {/* ICE CREAM */}
            <text
              x="105"
              y="78"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="11.5"
              fontWeight="500"
              letterSpacing="1.2"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              ICE CREAM
            </text>
          </g>
        </svg>
      </div>
      <div className="gold-divider mt-3" />
    </motion.div>
  );
}
