import { memo, type ReactNode, type ButtonHTMLAttributes } from "react";
import { Artwork } from "../presentation/Artwork";
import { react, type Reaction } from "./fx";

/** m:ss, or 0:00 for unknown times. */
export function formatTime(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

export const pad2 = (n: number) => String(n).padStart(2, "0");

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** The reaction drawn on click; the click handler runs first and never waits for it. */
  fx?: Reaction;
  tone?: "plain" | "primary" | "accent" | "ghost";
  size?: "sm" | "md" | "lg" | "xl";
  icon?: boolean;
};

/** A Sakuga button: plain at rest, ink outline and hard lavender shadow, reacts when used. */
export const SkButton = memo(function SkButton({ fx, tone = "plain", size = "md", icon, className = "", onClick, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      className={`sk-button sk-button--${tone} sk-button--${size}${icon ? " sk-button--icon" : ""} ${className}`}
      onClick={(event) => {
        onClick?.(event);
        if (fx) react(fx, event.currentTarget);
      }}
    />
  );
});

export const Panel = ({ className = "", label, children }: { className?: string; label?: string; children: ReactNode }) => (
  <section className={`sk-panel ${className}`} aria-label={label}>{children}</section>
);

/** Album art in an inked frame. */
export const Cover = memo(function Cover({ src, trackId, alt, className = "" }: {
  src?: string | null; trackId?: string; alt?: string; className?: string;
}) {
  return (
    <div className={`sk-cover ${className}`}>
      <Artwork src={src} trackId={trackId} alt={alt} />
    </div>
  );
});

/** A decorative katakana sound-effect word (screen readers skip it). */
export const Sfx = ({ word, className = "" }: { word: string; className?: string }) => (
  <span className={`sk-sfx ${className}`} aria-hidden="true" lang="ja" data-word={word}>{word}</span>
);

/** The manga hero texture: halftone dots and speed lines, pure CSS. */
export const HeroTexture = () => (
  <div className="sk-hero-texture" aria-hidden="true">
    <span className="sk-halftone" />
    <span className="sk-speedlines" />
  </div>
);
