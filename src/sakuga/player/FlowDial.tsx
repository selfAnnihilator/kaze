import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import { Wind } from "lucide-react";
import { react } from "../fx";

const quantize = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 20) / 20;
const SWEEP = 270;
const R = 46;
const ARC = (2 * Math.PI * R * SWEEP) / 360;

function describe(familiar: number) {
  if (familiar <= 0.25) return "New songs and artists in styles you like";
  if (familiar >= 0.75) return "More of your favourite songs and styles";
  return "Favourites mixed with new finds";
}

/**
 * Flow as a dial (sakuga-dial look). Dragging previews locally; the value is
 * committed once, on release, through the existing debounced Flow callback.
 */
export const FlowDial = memo(function FlowDial({ value, onChange, active, pending, onToggleFlow }: {
  value: number;
  onChange: (familiar: number) => void;
  active: boolean;
  pending: boolean;
  onToggleFlow: () => void;
}) {
  const [draft, setDraft] = useState(() => quantize(value));
  const dragging = useRef(false);
  useEffect(() => { if (!dragging.current) setDraft(quantize(value)); }, [value]);
  const commit = (next: number) => {
    dragging.current = false;
    setDraft(quantize(next));
    onChange(quantize(next));
  };
  const fresh = Math.round((1 - draft) * 100);
  return (
    <div className="sk-flow">
      <div className="sk-dial" style={{ "--sk-dial-turn": `${draft * SWEEP - SWEEP / 2}deg` } as CSSProperties}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle className="sk-dial-face" cx="60" cy="60" r="56" />
          <circle className="sk-dial-track" cx="60" cy="60" r={R} strokeDasharray={`${ARC} 999`} transform="rotate(135 60 60)" />
          <circle className="sk-dial-value" cx="60" cy="60" r={R} strokeDasharray={`${ARC * draft} 999`} transform="rotate(135 60 60)" />
        </svg>
        <span className="sk-dial-needle" aria-hidden="true" />
        <span className="sk-dial-hub" aria-hidden="true" />
        <input type="range" className="sk-dial-input" aria-label="Familiarity" min={0} max={1} step={0.05} value={draft}
          aria-valuetext={`${Math.round(draft * 100)}% familiar`}
          onPointerDown={() => { dragging.current = true; }}
          onChange={(e) => setDraft(quantize(parseFloat(e.target.value)))}
          onPointerUp={(e) => commit(parseFloat(e.currentTarget.value))}
          onKeyUp={(e) => commit(parseFloat(e.currentTarget.value))}
          onPointerCancel={() => { dragging.current = false; setDraft(quantize(value)); }} />
      </div>
      <div className="sk-flow-text">
        <h3>Flow</h3>
        <p>{describe(draft)}</p>
        <strong>{fresh}% fresh</strong>
        <button type="button" className={`sk-button sk-button--${active ? "accent" : "plain"} sk-button--sm`} disabled={pending}
          aria-pressed={active}
          onClick={(e) => { const el = e.currentTarget; onToggleFlow(); react(active ? "pause" : "select", el); }}>
          <Wind size={16} /> {active ? "Flow on" : "Start Flow"}
        </button>
      </div>
    </div>
  );
});
