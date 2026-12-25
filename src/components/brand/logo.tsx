import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex size-9 items-center justify-center overflow-hidden rounded-[11px] bg-[linear-gradient(135deg,#7c3aed_0%,#6366f1_55%,#2563eb_100%)] shadow-[0_8px_24px_-10px_rgba(124,58,237,0.9)]",
        className,
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" className="size-5 text-white" fill="none">
        <path
          d="M9 10.2c0-1 .8-1.8 1.8-1.8h7.9c.9 0 1.5 1 1 1.8l-3.4 5.6a1.2 1.2 0 0 1-2.1 0L9.2 11a1 1 0 0 1-.2-.8Z"
          fill="currentColor"
          opacity="0.95"
        />
        <path
          d="M9 21.8c0 1 .8 1.8 1.8 1.8h7.9c.9 0 1.5-1 1-1.8l-3.4-5.6a1.2 1.2 0 0 0-2.1 0L9.2 21a1 1 0 0 0-.2.8Z"
          fill="currentColor"
          opacity="0.75"
        />
        <path
          d="M22.6 9.4l1.2 2.6 2.6 1.2-2.6 1.2-1.2 2.6-1.2-2.6-2.6-1.2 2.6-1.2 1.2-2.6Z"
          fill="currentColor"
        />
      </svg>
    </span>
  );
}

export function Logo({
  className,
  href = "/",
  showText = true,
  textClassName,
}: {
  className?: string;
  href?: string;
  showText?: boolean;
  textClassName?: string;
}) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)}>
      <LogoMark className="transition-transform duration-300 group-hover:-rotate-6" />
      {showText ? (
        <span className={cn("text-[17px] font-bold tracking-tight", textClassName)}>
          ClipGenius<span className="text-gradient"> AI</span>
        </span>
      ) : null}
    </Link>
  );
}
