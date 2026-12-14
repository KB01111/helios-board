import { cn } from '@/lib/utils';

interface HeliosMarkProps {
  className?: string;
}

/**
 * Architectural Helios emblem: clean orbital meridian in deep cobalt blue.
 */
export function HeliosMark({ className }: HeliosMarkProps) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={cn('h-6 w-6 shrink-0', className)}
    >
      <rect
        x="1"
        y="1"
        width="26"
        height="26"
        rx="8"
        fill="var(--helios-surface)"
        stroke="var(--helios-border-strong)"
        strokeWidth="1.2"
      />
      <circle
        cx="14"
        cy="14"
        r="6.2"
        stroke="var(--helios-accent)"
        strokeWidth="1.8"
      />
      <circle cx="14" cy="14" r="2.3" fill="var(--helios-accent-ink)" />
      <path
        d="M14 4.75V6.6M14 21.4V23.25M4.75 14H6.6M21.4 14H23.25"
        stroke="var(--helios-text-muted)"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}
