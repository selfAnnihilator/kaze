import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { WindowedList } from "../presentation/WindowedList";

const CARD_MIN = 200;
/** A card is its square cover plus two text lines; the rest is the gap between rows.
 * At 4 across in a wide window (225px columns) this is the old fixed 286. */
const ROW_HEIGHT = (column: number) => column + 61;

/** How many cards fit across, from the grid's own width (no root state). */
function useColumns(min: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ columns: 4, width: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const width = el.clientWidth;
      const columns = Math.max(1, Math.floor(width / min));
      setSize((was) => (was.columns === columns && was.width === width ? was : { columns, width }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [min]);
  return { ref, ...size };
}

/** A row's height: fixed, or worked out from one card's width (square covers grow with it). */
export type RowHeight = number | ((cardWidth: number) => number);

/** Inked cards in rows that fill the width, windowed by row. */
export function CardGrid<T>({ items, card, label, empty, onEndReached, min = CARD_MIN, rowHeight = ROW_HEIGHT }: {
  items: readonly T[];
  /** Narrowest a card may get, and the height of one row of cards (the phone uses smaller ones). */
  min?: number;
  rowHeight?: RowHeight;
  card: (item: T) => ReactNode;
  label: string;
  empty: ReactNode;
  onEndReached?: () => void;
}) {
  const { ref, columns, width } = useColumns(min);
  const height = typeof rowHeight === "number" ? rowHeight : Math.round(rowHeight(Math.max(min, width / columns)));
  const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, i) => items.slice(i * columns, (i + 1) * columns));
  return (
    <div className="sk-album-grid" ref={ref}>
      {items.length === 0 ? empty : (
        <WindowedList items={rows} rowHeight={height} label={label} fill onEndReached={onEndReached}
          renderItem={(row) => <div className="sk-album-row" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>{row.map(card)}</div>} />
      )}
    </div>
  );
}
