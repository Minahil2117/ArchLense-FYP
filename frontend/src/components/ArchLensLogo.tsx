"use client";

import React from "react";

interface ArchLensLogoProps {
  className?: string;
}

export function ArchLensLogo({ className = "w-9 h-9" }: ArchLensLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="archlens-mark-grad" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#4338CA" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="15" fill="url(#archlens-mark-grad)" />
      <circle cx="30" cy="30" r="18" stroke="#FFFFFF" strokeOpacity="0.94" strokeWidth="3.6" />
      <line x1="43" y1="43" x2="52" y2="52" stroke="#FFFFFF" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="23" y1="24" x2="36" y2="30" stroke="#BFDBFE" strokeWidth="2.6" strokeLinecap="round" />
      <line x1="23" y1="36" x2="36" y2="30" stroke="#BFDBFE" strokeWidth="2.6" strokeLinecap="round" />
      <line x1="23" y1="24" x2="23" y2="36" stroke="#BFDBFE" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="23" cy="24" r="3.8" fill="#FFFFFF" />
      <circle cx="23" cy="36" r="3.8" fill="#FFFFFF" />
      <circle cx="36.5" cy="30" r="4.2" fill="#93C5FD" stroke="#FFFFFF" strokeWidth="1.8" />
    </svg>
  );
}
