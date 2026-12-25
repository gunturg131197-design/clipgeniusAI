import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ScoreRing({
  score,
  size = 64,
  strokeWidth = 5,
  className,
  label,
}: {
  score: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
  label?: ReactNode;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;
  const color =
    clamped >= 85 ? "#10b981" : clamped >= 70 ? "#84cc16" : clamped >= 55 ? "#f59e0b" : "#f43f5e";
  return (
    <div
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Score ${Math.round(clamped)}`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.22,1,0.36,1)" }}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[13px] font-bold leading-none" style={{ fontSize: size * 0.26 }}>
          {Math.round(clamped)}
        </span>
        {label ? <span className="mt-0.5 text-[8px] uppercase tracking-wide text-muted-foreground">{label}</span> : null}
      </span>
    </div>
  );
}

export function ScoreBar({ label, value }: { label: ReactNode; value: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums">{clamped}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-[linear-gradient(90deg,#7c3aed,#2563eb)]"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
