import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors duration-150 ease-out",
  {
    variants: {
      variant: {
        neutral: "bg-background-secondary text-foreground border border-border",
        dark: "bg-brand text-on-brand",
        success: "bg-success-soft text-success-text",
        warning: "bg-warning-soft text-warning-text",
        error: "bg-error-soft text-error-text",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

function Badge({ className, variant, dot = false, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && (
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full shrink-0",
            variant === "success"
              ? "bg-success"
              : variant === "warning"
                ? "bg-warning"
                : variant === "error"
                  ? "bg-error"
                  : variant === "dark"
                    ? "bg-on-brand"
                    : "bg-muted"
          )}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

export { Badge, badgeVariants };