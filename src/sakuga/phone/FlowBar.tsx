import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import { Wind } from "lucide-react";
import { react } from "../fx";
import type { FlowProps } from "../SideColumn";

const quantize = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 20) / 20;

/**
 * Flow as a draggable bar: Familiar on the left, Fresh on the right. Dragging previews
 * locally; the value is committed once, on release, through the same debounced Flow
 * callback as the desktop dial. The backend's value is "familiar", so the bar shows 1 − it.
 */
export const FlowBar = memo(function FlowBar({ value, onChange, active, pending, onToggleFlow }: FlowProps) {
  const [fresh, setFresh] = useState(() => quantize(1 - value));
  const dragging = useRef(false);
  useEffect(() => { if (!dragging.current) setFresh(quantize(1 - value)); }, [value]);
  const commit = (next: number) => {
    dragging.current = false;
    setFresh(quantize(next));
    onChange(quantize(1 - next));
  };
  const percent = Math.round(fresh * 100);
  return (
    <section className="sk-panel skp-flow" aria-label="Flow">
      <header className="skp-flow-head">
        <h2>Flow</h2>
        <strong>{percent}% fresh</strong>
        <button type="button" className={`sk-button sk-button--${active ? "accent" : "plain"} sk-button--sm`} disabled={pending} aria-pressed={active}
          onClick={(e) => { const el = e.currentTarget; onToggleFlow(); react(active ? "pause" : "select", el); }}>
          <Wind size={15} /> {active ? "Flow on" : "Start Flow"}
        </button>
      </header>
      <input type="range" className="skp-flow-range" aria-label="Fresh songs" min={0} max={1} step={0.05} value={fresh}
        aria-valuetext={`${percent}% fresh`} style={{ "--sk-fill": `${percent}%` } as CSSProperties}
        onPointerDown={() => { dragging.current = true; }}
        onChange={(e) => setFresh(quantize(parseFloat(e.target.value)))}
        onPointerUp={(e) => commit(parseFloat(e.currentTarget.value))}
        onKeyUp={(e) => commit(parseFloat(e.currentTarget.value))}
        onPointerCancel={() => { dragging.current = false; setFresh(quantize(1 - value)); }} />
      <div className="skp-flow-ends" aria-hidden="true"><span>◀ Familiar</span><span>Fresh ▶</span></div>
    </section>
  );
});
