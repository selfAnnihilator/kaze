import type { CSSProperties } from "react";

/**
 * Sakuga loaders (Figma "Sakuga — loaders"): the startup charge-up, ink-sketch skeletons with a
 * halftone shimmer, and the ticks around the play button while a song buffers. All motion is CSS
 * (transform and opacity only), follows the light or dark theme through the --sk-* tokens, pauses
 * while the window is hidden and stays still with reduced motion. No timers, no React state.
 */

/** Speed lines rushing in toward the tile: [side, vertical offset, length] in design units. */
const SPEED_LINES: readonly [number, number, number][] = [
  [-1, -70, 120], [-1, -30, 170], [-1, 15, 90], [-1, 55, 140], [-1, 95, 110],
  [1, -80, 130], [1, -40, 90], [1, 5, 160], [1, 45, 120], [1, 85, 100],
];

/** First screen while the app opens: the 風 tile squashes, stretches and lands with ドン!. */
export function StartupLoader() {
  return (
    <div className="sk-startup" role="status" aria-label="Opening Kaze">
      <div className="sk-charge" aria-hidden="true">
        {SPEED_LINES.map(([side, dy, len], i) => <span key={i} className="sk-charge-line" style={{ "--side": side, "--dy": dy, "--len": len } as CSSProperties} />)}
        <span className="sk-charge-tile" lang="ja">風</span>
        <span className="sk-sfx sk-charge-don" lang="ja">ドン!</span>
      </div>
      <span className="sk-charge-name">KAZE</span>
      <span className="sk-sfx sk-charge-rumble" lang="ja" aria-hidden="true">ゴゴゴ</span>
    </div>
  );
}

const TITLE_WIDTHS = [62, 48, 70, 40, 56, 66, 44, 58];
const SUB_WIDTHS = [38, 30, 46, 24, 34, 42, 28, 36];

/** Ink-sketch placeholder rows (or cards) in the shape of what is loading. */
export function Skeleton({ rows = 6, variant = "rows", label = "Loading" }: { rows?: number; variant?: "rows" | "cards"; label?: string }) {
  return (
    <div className={`sk-skeleton sk-skeleton--${variant}`} role="status" aria-label={label}>
      <span className="sk-sfx sk-skeleton-sfx" lang="ja" aria-hidden="true">ゴゴゴ</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="sk-skeleton-item" aria-hidden="true" style={{ "--tw": TITLE_WIDTHS[i % 8], "--sw": SUB_WIDTHS[i % 8] } as CSSProperties}>
          {variant === "rows" && <span className="sk-skeleton-num" />}
          <span className="sk-skeleton-cover" />
          <span className="sk-skeleton-text"><span className="sk-skeleton-title" /><span className="sk-skeleton-sub" /></span>
          {variant === "rows" && <span className="sk-skeleton-act" />}
        </div>
      ))}
    </div>
  );
}

const TICKS = 8;

/** Ink ticks around the play button, lighting up in turn while the song buffers, with a カチ…. */
export function PlayTicks() {
  return (
    <span className="sk-ticks" aria-hidden="true">
      {Array.from({ length: TICKS }, (_, i) => <span key={i} className="sk-tick" style={{ "--i": i } as CSSProperties} />)}
      <span className="sk-sfx sk-kachi" lang="ja">カチ…</span>
    </span>
  );
}
