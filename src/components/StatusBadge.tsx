import React from "react";
import { Badge } from "@/components/ui/badge";

export type BadgeTone =
  | "neutral"
  | "dark"
  | "success"
  | "warning"
  | "error"
  // Compatibility aliases mapped strictly to neutral/dark/status
  | "teal"
  | "coral"
  | "indigo"
  | "emerald"
  | "amber"
  | "slate"
  | "rose";

function mapTone(
  tone: BadgeTone
): "neutral" | "dark" | "success" | "warning" | "error" {
  switch (tone) {
    case "emerald":
    case "success":
      return "success";
    case "amber":
    case "warning":
      return "warning";
    case "rose":
    case "coral":
    case "error":
      return "error";
    case "indigo":
    case "teal":
    case "dark":
      return "dark";
    case "slate":
    case "neutral":
    default:
      return "neutral";
  }
}

export function StatusBadge({
  label,
  tone = "neutral",
  dot = false,
}: {
  label: string;
  tone?: BadgeTone;
  dot?: boolean;
}) {
  return (
    <Badge variant={mapTone(tone)} dot={dot}>
      {label}
    </Badge>
  );
}

export function getItemStatusTone(status: string): BadgeTone {
  switch (status) {
    case "recovered":
      return "success";
    case "matched":
    case "claimed":
      return "dark";
    case "open":
    default:
      return "warning";
  }
}

export function getMatchStatusTone(status: string): BadgeTone {
  switch (status) {
    case "recovered":
    case "approved":
      return "success";
    case "needs_review":
      return "warning";
    case "rejected":
      return "error";
    case "verification_in_progress":
    case "pending":
    default:
      return "neutral";
  }
}

export function formatMatchStatusLabel(status: string): string {
  switch (status) {
    case "pending":
      return "Pending verification";
    case "verification_in_progress":
      return "Verification in progress";
    case "needs_review":
      return "Action: Staff review";
    case "approved":
      return "Ready for pickup";
    case "rejected":
      return "Declined";
    case "recovered":
      return "Recovered";
    default:
      return status;
  }
}
