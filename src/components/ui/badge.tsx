import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-5 transition-colors [&_svg]:size-3",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary/12 text-primary",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        outline: "border-border text-muted-foreground",
        success: "border-emerald-500/25 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
        warning: "border-amber-500/25 bg-amber-500/12 text-amber-600 dark:text-amber-400",
        destructive: "border-rose-500/25 bg-rose-500/12 text-rose-600 dark:text-rose-400",
        blue: "border-blue-500/25 bg-blue-500/12 text-blue-600 dark:text-blue-400",
        violet: "border-violet-500/25 bg-violet-500/12 text-violet-600 dark:text-violet-300",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
