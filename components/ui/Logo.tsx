import { cn } from "@/lib/cn";

/** A price path that touches its floor: the bottom, called. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={cn("size-5", className)} fill="none" aria-hidden>
      <path
        d="M2.6 4.6 6.9 9.9 9.9 15 12.2 8.6 17.4 4.1"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M5.2 18.2h9.4" stroke="#7ccba8" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className="text-fg" />
      <span className="text-[14px] font-semibold tracking-[0.2em] text-fg">BOTTOM</span>
    </span>
  );
}
