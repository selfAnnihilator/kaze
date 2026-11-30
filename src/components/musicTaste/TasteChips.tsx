/** A labelled group of toggle chips with a "N selected" count (PC Music Taste). */
export function TasteChips({ label, options, selected, disabled, onToggle }: {
  label: string;
  options: readonly string[];
  selected: readonly string[];
  disabled: boolean;
  onToggle: (value: string) => void;
}) {
  const chosen = new Set(selected.map((name) => name.toLowerCase()));
  return (
    <fieldset className="taste-group" disabled={disabled}>
      <legend>{label} <span className="taste-count">{selected.length} selected</span></legend>
      <div className="taste-choices">
        {options.map((name) => (
          <button type="button" key={name} aria-pressed={chosen.has(name.toLowerCase())} onClick={() => onToggle(name)}>
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
