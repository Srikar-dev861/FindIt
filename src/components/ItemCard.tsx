import React from "react";
import Link from "next/link";
import { ArrowRight, Calendar, MapPin } from "lucide-react";
import { PublicItem } from "@/lib/types";
import { formatRecordCode } from "@/lib/utils";
import { ItemImage } from "./ItemImage";
import { StatusBadge } from "./StatusBadge";

export function ItemCard({
  item,
  matchHref,
  matchScore,
}: {
  item: PublicItem;
  matchHref?: string;
  matchScore?: number;
}) {
  const isLost = item.item_type === "lost";
  const shortCode = formatRecordCode(item.id);

  const ctaHref = matchHref
    ? matchHref
    : isLost
      ? `/report/found?ref=${encodeURIComponent(item.name)}`
      : `/explore?q=${encodeURIComponent(item.name)}`;

  const ctaLabel = matchHref
    ? typeof matchScore === "number"
      ? `View match (${matchScore}/100)`
      : "View match"
    : isLost
      ? "Report if found"
      : "View details";

  return (
    <article
      className="group flex h-full flex-col rounded-[var(--findit-radius-outer)] border border-border bg-surface p-2 transition-colors duration-200 ease-out hover:border-border-strong"
    >
      {/* Image with inner radius = outer radius - padding = 8px */}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[var(--findit-radius-inner)] bg-background-secondary">
        <ItemImage
          src={item.image_url}
          alt={item.name}
          className="h-full w-full object-cover"
        />
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3 px-2 pt-3 pb-2">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <StatusBadge
              label={isLost ? "Lost" : "Found"}
              tone={isLost ? "warning" : "dark"}
            />
            <span className="font-mono text-xs text-muted tabular-nums">{shortCode}</span>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-muted">{item.category}</span>
            <h3 className="font-display text-[15px] font-semibold leading-snug text-foreground line-clamp-1">
              {item.name}
            </h3>
          </div>

          <div className="flex flex-col gap-1 text-xs text-muted">
            <div className="flex items-center gap-1.5">
              <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate">{item.location}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-mono tabular-nums">{item.event_date}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
          <Link
            href={ctaHref}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:text-muted transition-colors duration-150 ease-out"
          >
            <span>{ctaLabel}</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
          {item.status === "recovered" && (
            <StatusBadge label="Recovered" tone="success" />
          )}
        </div>
      </div>
    </article>
  );
}