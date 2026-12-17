import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { WindowedList } from "../presentation/WindowedList";

const CARD_MIN = 200;
const ROW_HEIGHT = 286;

/** How many cards fit across, from the grid's own width (no root state). */
function useColumns() {
  const ref = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(4);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setColumns(Math.max(1, Math.floor(el.clientWidth / CARD_MIN)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, columns };
}

/** Inked cards in rows that fill the width, windowed by row. */
export function CardGrid<T>({ items, card, label, empty, onEndReached }: {
  items: readonly T[];
  card: (item: T) => ReactNode;
  label: string;
  empty: ReactNode;
  onEndReached?: () => void;
}) {
  const { ref, columns } = useColumns();
  const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, i) => items.slice(i * columns, (i + 1) * columns));
  return (
    <div className="sk-album-grid" ref={ref}>
      {items.length === 0 ? empty : (
        <WindowedList items={rows} rowHeight={ROW_HEIGHT} label={label} fill onEndReached={onEndReached}
          renderItem={(row) => <div className="sk-album-row" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>{row.map(card)}</div>} />
      )}
    </div>
  );
}
