"use client";

import React from 'react';
import Image from 'next/image';

export function DeenLogoMark({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <div className={`relative shrink-0 overflow-hidden rounded-xl shadow-xs aspect-square flex items-center justify-center bg-[#FF5500] ${className}`}>
      <Image
        src="/deencommerce_logo.jpg"
        alt="DEEN Commerce Logo"
        width={48}
        height={48}
        priority
        className="w-full h-full object-cover select-none"
      />
    </div>
  );
}

export interface DeenLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export function DeenLogo({
  className = "",
  size = 'md',
  showText = true
}: DeenLogoProps) {
  const markDimensions = size === 'sm' ? 'w-7 h-7 !rounded-lg' : size === 'lg' ? 'w-10 h-10 !rounded-xl' : 'w-8 h-8 !rounded-xl';

  return (
    <div className={`flex items-center gap-2.5 min-w-0 select-none ${className}`}>
      <DeenLogoMark className={markDimensions} />
      {showText && (
        <div className="flex flex-col min-w-0">
          <span className="font-headline font-black text-[13px] tracking-tight text-slate-900 dark:text-white leading-tight whitespace-nowrap">
            DEEN COMMERCE
          </span>
          <span className="text-[10px] font-bold text-primary dark:text-orange-400 uppercase tracking-wider leading-tight whitespace-nowrap">
            Sales &amp; Growth
          </span>
        </div>
      )}
    </div>
  );
}
