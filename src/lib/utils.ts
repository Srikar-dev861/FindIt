import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRecordCode(id: string | undefined | null, fallback = "REC"): string {
  if (!id) return fallback;
  const parts = id.split("-").filter(Boolean);
  if (parts[0] === "demo" && parts.length >= 3) {
    const prefix = parts[1] === "lost" ? "LST" : parts[1] === "found" ? "FND" : "MCH";
    const slug = parts.slice(2, -1).join("-") || parts[2];
    const num = /^\d+$/.test(parts[parts.length - 1]) ? parts[parts.length - 1] : "";
    return `${prefix}-${slug.toUpperCase()}${num ? `-${num}` : ""}`;
  }
  if (parts.length >= 2) {
    const prefix =
      parts[0] === "lost"
        ? "LST"
        : parts[0] === "found"
          ? "FND"
          : parts[0] === "match"
            ? "MCH"
            : parts[0] === "claim"
              ? "VRF"
              : parts[0] === "rec"
                ? "REC"
                : parts[0].slice(0, 3).toUpperCase();
    const tail = parts[parts.length - 1].slice(0, 8).toUpperCase();
    return `${prefix}-${tail}`;
  }
  return id.slice(0, 8).toUpperCase();
}
