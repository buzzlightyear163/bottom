import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Panel({ className, ...rest }: ComponentProps<"section">) {
  return <section className={cn("surface", className)} {...rest} />;
}

/** Panel title row. Sentence-case title, optional quiet meta on the right. */
export function PanelHeader({ title, right, className }: { title: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-5 py-3", className)}>
      <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-fg">{title}</h2>
      {right && <div className="flex items-center gap-3 text-[13px] text-fg-subtle">{right}</div>}
    </div>
  );
}

export function LiveDot({ className }: { className?: string }) {
  return (
    <span className={cn("relative inline-flex size-1.5 shrink-0", className)} aria-hidden>
      <span className="anim-live absolute inset-0 rounded-full bg-accent" />
    </span>
  );
}

export function Chip({ children, tone = "default", className }: { children: ReactNode; tone?: "default" | "accent"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-2 rounded-md px-2.5 font-mono text-[11.5px] tracking-[0.06em] whitespace-nowrap",
        tone === "accent" ? "bg-accent/10 text-accent" : "bg-ink-800 text-fg-muted",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn("anim-spin size-3.5", className)} fill="none" aria-hidden>
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.6" />
      <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function CheckGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn("size-3.5", className)} fill="none" aria-hidden>
      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowUpRight({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn("size-3", className)} fill="none" aria-hidden>
      <path d="M5 11 11 5M6 5h5v5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Label, big number, optional context line. */
export function Stat({
  label,
  value,
  sub,
  valueClassName,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  valueClassName?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col px-5 py-4", className)}>
      <span className="eyebrow">{label}</span>
      <span className={cn("mt-2 font-mono text-[24px] leading-none tracking-[-0.02em] text-fg tnum whitespace-nowrap", valueClassName)}>{value}</span>
      {sub && <span className="mt-2 truncate text-[13px] text-fg-muted">{sub}</span>}
    </div>
  );
}

/** Designed empty state: what will appear here, and when. */
export function EmptyState({
  title,
  body,
  align = "center",
  className,
  children,
}: {
  title: ReactNode;
  body?: ReactNode;
  align?: "center" | "start";
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col justify-center px-6 py-10",
        align === "center" ? "items-center text-center" : "items-start text-left",
        className,
      )}
    >
      <span className="mb-4 h-[3px] w-8 rounded-full bg-accent/70" aria-hidden />
      <p className="text-[15px] font-medium text-fg">{title}</p>
      {body && <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-fg-muted">{body}</p>}
      {children}
    </div>
  );
}

/** Marks a section that shows demo data until launch. */
export function DemoTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-sm bg-white/[0.06] px-1.5 font-mono text-[10.5px] tracking-[0.08em] text-fg-muted",
        className,
      )}
      title="Demo data until launch"
    >
      DEMO
    </span>
  );
}

export function Dash() {
  return <span className="text-fg-faint">—</span>;
}
