import React from "react";
import Image from "next/image";

interface LumaLogoProps {
  size?: number;
  className?: string;
}

export function LumaLogo({ size = 28, className = "" }: LumaLogoProps) {
  return (
    <Image
      src="/luma-logo.png"
      alt=""
      width={size}
      height={size}
      priority
      className={`flex-shrink-0 rounded-lg object-contain ${className}`.trim()}
    />
  );
}
