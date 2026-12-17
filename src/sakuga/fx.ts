import { effectsEnabled } from "./effectsPreference";

/**
 * The anime reactions, drawn by the Sakuga VFX core (public/sakuga-vfx/core.js, MIT).
 * The core draws on one canvas over the page and stops its animation loop when
 * nothing is moving, so it costs nothing at rest and never runs on playback ticks.
 * It also drops every effect under prefers-reduced-motion.
 */
type Point = { x: number; y: number; w: number; h: number };
type Opts = Record<string, unknown>;
type Core = {
  at: (el: Element, fx?: number, fy?: number) => Point;
  burst: (x: number, y: number, o?: Opts) => void;
  puff: (x: number, y: number, o?: Opts) => void;
  ticks: (x: number, y: number, o?: Opts) => void;
  slash: (x: number, y: number, o?: Opts) => void;
  splash: (x: number, y: number, o?: Opts) => void;
  lines: (x: number, y: number, o?: Opts) => void;
  kira: (x: number, y: number, o?: Opts) => void;
  shards: (x: number, y: number, o?: Opts) => void;
  sfx: (word: string, x: number, y: number, o?: Opts) => void;
  later: (ms: number, f: () => void) => void;
  hollow: () => Opts;
};

declare global {
  interface Window { SakugaFX?: Core }
}

let loading: Promise<void> | null = null;

/** Loads the core once, as a plain script (it is not a module). */
export function loadSakugaFx(): Promise<void> {
  if (window.SakugaFX) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "/sakuga-vfx/core.js";
    script.onload = () => resolve();
    script.onerror = () => { loading = null; reject(new Error("Sakuga effects failed to load")); };
    document.head.append(script);
  });
  return loading;
}

export type Reaction = "play" | "pause" | "skip" | "like" | "unlike" | "tab" | "toggle" | "press" | "select" | "queue";

/** One reaction per kind: the hit, at most one word, a little follow-through. */
const REACTIONS: Record<Reaction, (f: Core, c: Point) => void> = {
  play: (f, c) => {
    f.burst(c.x, c.y, { r: c.w * 0.75, spikes: 14 });
    f.puff(c.x - c.w * 0.6, c.y + c.h * 0.4, { n: 3, size: 10, vx: -20 });
    f.puff(c.x + c.w * 0.6, c.y + c.h * 0.4, { n: 3, size: 10, vx: 20 });
    f.sfx("don", c.x + c.w * 0.5, c.y - c.h * 0.9, { size: 72 });
  },
  pause: (f, c) => f.puff(c.x, c.y - c.h * 0.4, { n: 3, size: 8, life: 0.45 }),
  skip: (f, c) => {
    f.lines(c.x, c.y, { n: 6, len: 36, life: 0.28 });
    f.sfx("shu", c.x, c.y - c.h, { size: 44 });
  },
  like: (f, c) => {
    f.slash(c.x, c.y, { len: c.w * 2.4, ang: -0.45 });
    f.ticks(c.x, c.y, { n: 7, r: c.w * 0.6, len: 14, fan: 0.6, dir: -Math.PI / 2 });
    f.sfx("shakin", c.x + c.w * 0.4, c.y - c.h * 1.1, { size: 56 });
  },
  unlike: (f, c) => f.puff(c.x, c.y, { n: 3, size: 7, life: 0.4 }),
  tab: (f, c) => {
    f.ticks(c.x + c.w * 0.5, c.y, { n: 3, r: 14, len: 9, dir: 0, fan: 0.5 });
    f.puff(c.x - c.w * 0.3, c.y + c.h * 0.4, { n: 2, size: 7, vx: -12 });
  },
  toggle: (f, c) => {
    f.splash(c.x + c.w * 0.3, c.y, { w: 30, h: 22 });
    f.sfx("pachin", c.x, c.y - c.h * 1.2, { size: 40 });
  },
  press: (f, c) => f.ticks(c.x, c.y - c.h * 0.4, { n: 3, r: c.w * 0.5, len: 8 }),
  select: (f, c) => {
    f.kira(c.x - c.w * 0.4, c.y, { r: 8 });
    f.sfx("kachi", c.x + c.w * 0.3, c.y - c.h, { size: 36, ...f.hollow() });
  },
  queue: (f, c) => {
    f.puff(c.x - c.w * 0.45, c.y + c.h * 0.3, { n: 2, size: 8, vx: -14 });
    f.puff(c.x + c.w * 0.45, c.y + c.h * 0.3, { n: 2, size: 8, vx: 14 });
  },
};

/** Fires a reaction at an element. State changes never wait for it. */
export function react(kind: Reaction, target: Element | null | undefined) {
  const core = window.SakugaFX;
  if (!core || !target || !effectsEnabled()) return;
  REACTIONS[kind](core, core.at(target));
}
