"use client";

import React, { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

export function ItemImage({
  src,
  alt,
  className = "w-full h-44 object-cover",
  fallbackLabel = "No photo attached",
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-2 bg-background-secondary text-muted",
          className
        )}
      >
        <ImageOff className="h-5 w-5 text-muted" strokeWidth={1.75} aria-hidden="true" />
        <span className="text-xs font-medium text-muted">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn("bg-background-secondary", className)}
    />
  );
}
