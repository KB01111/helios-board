import { useState } from 'react';
import {
  ArrowsLeftRight,
  Columns,
  DeviceMobile,
  Monitor,
  SlidersHorizontal,
} from '@phosphor-icons/react';
import type { VisualComparisonArtifact } from '@/domain/types';
import {
  EvidenceStatusGlyph,
  evidenceStatusLabel,
  evidenceStatusTone,
} from '@/features/board/StageVisuals';
import { cn } from '@/lib/utils';

interface VisualComparisonPanelProps {
  artifact: VisualComparisonArtifact;
}

/**
 * Deterministic vector sample render representing Helios PR Agent visual captures.
 * Explicitly labeled as a Demo Sample Artifact so it is never confused with live screenshots.
 */
function SampleArtifactCanvas({
  phase,
  viewport,
  variant,
}: {
  phase: 'before' | 'after';
  viewport: 'desktop' | 'mobile';
  variant: VisualComparisonArtifact['variant'];
}) {
  const isBefore = phase === 'before';
  const isMobile = viewport === 'mobile';

  return (
    <div
      className={cn(
        'relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl border p-3',
        isBefore
          ? 'border-white/10 bg-[#1a1a1a] text-[#d4d4d4]'
          : 'border-white/10 bg-[#141414] text-[#ececec]',
      )}
    >
      {/* Simulated App Frame Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-white/20" />
          <span className="h-2 w-2 rounded-full bg-white/20" />
          <span className="ml-1 font-mono text-[10px] text-white/60">
            {isMobile ? '390 × 844' : '1440 × 900'} · {isBefore ? 'baseline' : 'candidate'}
          </span>
        </div>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 font-mono text-[9.5px] font-medium',
            isBefore
              ? 'bg-amber-500/15 text-amber-300'
              : 'bg-emerald-500/15 text-emerald-300',
          )}
        >
          {variant === 'gpu-animation'
            ? isBefore
              ? '24.3ms frame'
              : '4.1ms GPU'
            : variant === 'mobile-nav'
              ? isBefore
                ? 'Overflow +148px'
                : '0px overflow'
              : isBefore
                ? 'No SHA lock'
                : 'SHA verified'}
        </span>
      </div>

      {/* Visual UI Wireframe Diff Representation */}
      <div
        className={cn(
          'my-3 flex flex-1 gap-2',
          isMobile ? 'mx-auto w-[144px] flex-col rounded-lg border border-white/10 bg-[#1f1f1f] p-2' : 'items-stretch',
        )}
      >
        {!isMobile && (
          <div className="w-12 shrink-0 space-y-1.5 rounded-md bg-white/[0.05] p-1.5">
            <div className="h-2 w-full rounded bg-white/15" />
            <div className="h-2 w-4/5 rounded bg-blue-500/50" />
            <div className="h-2 w-3/4 rounded bg-white/10" />
          </div>
        )}

        <div className={cn('grid flex-1 gap-1.5', isMobile ? 'grid-cols-1' : 'grid-cols-3')}>
          {[0, 1, 2].map((col) => (
            <div
              key={col}
              className={cn(
                'flex flex-col gap-1.5 rounded-lg border p-1.5',
                isBefore && col === 1
                  ? 'translate-y-0.5 border-red-400/50 bg-red-500/10'
                  : 'border-white/10 bg-white/[0.03]',
              )}
            >
              <div className="h-1.5 w-10 rounded bg-white/25" />
              <div
                className={cn(
                  'rounded border p-1.5',
                  !isBefore && col === 1
                    ? 'border-emerald-400/50 bg-emerald-500/10'
                    : 'border-white/10 bg-white/[0.04]',
                )}
              >
                <div className="h-1.5 w-4/5 rounded bg-white/40" />
                <div className="mt-1 h-1 w-3/5 rounded bg-white/20" />
              </div>
              {!isMobile && (
                <div className="rounded border border-white/10 bg-white/[0.03] p-1.5">
                  <div className="h-1.5 w-3/4 rounded bg-white/30" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Caption footer */}
      <div className="flex items-center justify-between text-[10.5px] text-white/70">
        <span className="truncate">
          {isBefore ? 'Baseline render' : 'Verified candidate render'}
        </span>
        <span className="font-mono text-[10px] text-white/45">Sample</span>
      </div>
    </div>
  );
}

export function VisualComparisonPanel({ artifact }: VisualComparisonPanelProps) {
  const [compareMode, setCompareMode] = useState<'slider' | 'side-by-side'>('slider');
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>(artifact.viewport);
  const [splitPercent, setSplitPercent] = useState(52);

  return (
    <div className="rounded-2xl border border-[var(--helios-border)] bg-[var(--helios-surface)] p-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-[13.5px] font-semibold text-[var(--helios-text-primary)]">
              {artifact.label}
            </h4>
            <span className="rounded-full bg-[var(--helios-accent-muted)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--helios-accent-ink)]">
              Demo sample
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium',
                evidenceStatusTone(artifact.status),
              )}
            >
              <EvidenceStatusGlyph status={artifact.status} className="h-3.5 w-3.5" />
              {evidenceStatusLabel(artifact.status)}
            </span>
          </div>
          <p className="mt-1 text-[12.5px] text-[var(--helios-text-secondary)]">
            {artifact.diffSummary}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Desktop / Mobile preview switch */}
          <div
            role="group"
            aria-label="Artifact preview viewport"
            className="inline-flex rounded-xl bg-[var(--helios-column)] p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              aria-pressed={viewport === 'desktop'}
              className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] transition-colors',
                viewport === 'desktop'
                  ? 'bg-[var(--helios-surface)] font-medium text-[var(--helios-text-primary)] shadow-xs'
                  : 'text-[var(--helios-text-muted)] hover:text-[var(--helios-text-primary)]',
              )}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              aria-pressed={viewport === 'mobile'}
              className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] transition-colors',
                viewport === 'mobile'
                  ? 'bg-[var(--helios-surface)] font-medium text-[var(--helios-text-primary)] shadow-xs'
                  : 'text-[var(--helios-text-muted)] hover:text-[var(--helios-text-primary)]',
              )}
            >
              <DeviceMobile className="h-3.5 w-3.5" />
              <span>Mobile</span>
            </button>
          </div>

          {/* Slider / Side-by-side mode switch */}
          <div
            role="group"
            aria-label="Visual comparison mode"
            className="inline-flex rounded-xl bg-[var(--helios-column)] p-0.5"
          >
            <button
              type="button"
              onClick={() => setCompareMode('slider')}
              aria-pressed={compareMode === 'slider'}
              className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] transition-colors',
                compareMode === 'slider'
                  ? 'bg-[var(--helios-surface)] font-medium text-[var(--helios-text-primary)] shadow-xs'
                  : 'text-[var(--helios-text-muted)] hover:text-[var(--helios-text-primary)]',
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Slider</span>
            </button>
            <button
              type="button"
              onClick={() => setCompareMode('side-by-side')}
              aria-pressed={compareMode === 'side-by-side'}
              className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] transition-colors',
                compareMode === 'side-by-side'
                  ? 'bg-[var(--helios-surface)] font-medium text-[var(--helios-text-primary)] shadow-xs'
                  : 'text-[var(--helios-text-muted)] hover:text-[var(--helios-text-primary)]',
              )}
            >
              <Columns className="h-3.5 w-3.5" />
              <span>Split</span>
            </button>
          </div>
        </div>
      </div>

      {/* Comparison Surface */}
      {compareMode === 'slider' ? (
        <div className="mt-3.5 space-y-3">
          <div className="relative h-48 w-full overflow-hidden rounded-xl">
            <div className="absolute inset-0">
              <SampleArtifactCanvas phase="after" viewport={viewport} variant={artifact.variant} />
            </div>

            <div
              className="absolute inset-0"
              style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
            >
              <SampleArtifactCanvas phase="before" viewport={viewport} variant={artifact.variant} />
            </div>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[var(--helios-accent-ink)] shadow-sm"
              style={{ left: `${splitPercent}%` }}
            >
              <div className="absolute top-1/2 -left-3 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--helios-accent-border)] bg-[var(--helios-elevated)] text-[var(--helios-accent-ink)] shadow-md">
                <ArrowsLeftRight weight="bold" className="h-3 w-3" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="shrink-0 font-mono text-[11px] text-[var(--helios-text-muted)]">
              Before
            </span>
            <input
              type="range"
              min={5}
              max={95}
              value={splitPercent}
              onChange={(e) => setSplitPercent(Number(e.target.value))}
              aria-label="Visual comparison split position"
              className="h-1.5 flex-1 cursor-pointer accent-[var(--helios-accent)]"
            />
            <span className="shrink-0 font-mono text-[11px] text-[var(--helios-text-muted)]">
              After ({splitPercent}%)
            </span>
          </div>
        </div>
      ) : (
        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="text-[12px] font-medium text-[var(--helios-text-secondary)]">
              {artifact.beforeTitle}
            </div>
            <div className="h-44">
              <SampleArtifactCanvas phase="before" viewport={viewport} variant={artifact.variant} />
            </div>
            <p className="text-[11.5px] text-[var(--helios-text-muted)]">
              {artifact.beforeCaption}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="text-[12px] font-medium text-[var(--helios-text-secondary)]">
              {artifact.afterTitle}
            </div>
            <div className="h-44">
              <SampleArtifactCanvas phase="after" viewport={viewport} variant={artifact.variant} />
            </div>
            <p className="text-[11.5px] text-[var(--helios-text-muted)]">
              {artifact.afterCaption}
            </p>
          </div>
        </div>
      )}

      {/* Artifact Metadata Footer */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--helios-border)] pt-2.5 font-mono text-[11px] text-[var(--helios-text-muted)]">
        <span>Commit {artifact.commitSha.slice(0, 7)}</span>
        <span>Prepared for Helios PR Agent Visual Intelligence</span>
      </div>
    </div>
  );
}
