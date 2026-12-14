import { cn } from '@/lib/utils';

interface HeliosMarkProps {
  className?: string;
}

/**
 * Custom architectural Helios emblem: precision orbital ring + warm solar meridian.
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
        rx="7"
        fill="var(--helios-surface)"
        stroke="var(--helios-border-strong)"
        strokeWidth="1.25"
      />
      <circle
        cx="14"
        cy="14"
        r="6.25"
        stroke="var(--helios-accent)"
        strokeWidth="1.75"
      />
      <circle cx="14" cy="14" r="2.2" fill="var(--helios-accent)" />
      <path
        d="M14 4.5V6.5M14 21.5V23.5M4.5 14H6.5M21.5 14H23.5"
        stroke="var(--helios-text-muted)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
