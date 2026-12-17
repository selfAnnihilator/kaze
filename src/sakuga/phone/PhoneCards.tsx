import { memo, type ReactNode } from "react";
import { Ellipsis, Play } from "lucide-react";
import { CardGrid } from "../CardGrid";
import { Cover } from "../parts";
import { react } from "../fx";

export type PhoneCardData = {
  key: string; title: string; sub: string; cover?: string | null; trackId?: string;
  open: () => void; play?: () => void; more?: () => void;
};

/** Phone cards: two across at 390px, rows windowed. */
export const PHONE_CARD_MIN = 150;
/** A phone card is its square cover plus two text lines and its frame; the rest is the gap
 * between rows. Measured on a 360dp phone: a 150 px column holds a 188 px card. */
export const PHONE_CARD_ROW = (column: number) => column + 52;

/** An inked cover card: tap opens it; the pink button plays it; ⋯ offers more. */
export const PhoneCard = memo(function PhoneCard({ card }: { card: PhoneCardData }) {
  return (
    <div className="skp-card">
      <button type="button" className="skp-card-open" aria-label={`Open ${card.title}`} onClick={(e) => { react("select", e.currentTarget); card.open(); }}>
        <Cover className="sk-cover--card" src={card.cover} trackId={card.trackId} alt="" />
        <strong>{card.title}</strong>
        <span>{card.sub}</span>
      </button>
      {card.play && (
        <button type="button" className="skp-card-play" aria-label={`Play ${card.title}`} onClick={(e) => { react("play", e.currentTarget); card.play?.(); }}>
          <Play size={16} />
        </button>
      )}
      {card.more && (
        <button type="button" className="skp-card-more" aria-label={`More for ${card.title}`} onClick={card.more}><Ellipsis size={16} /></button>
      )}
    </div>
  );
});

export function PhoneCardGrid({ cards, label, empty }: { cards: PhoneCardData[]; label: string; empty: ReactNode }) {
  return (
    <CardGrid items={cards} label={label} min={PHONE_CARD_MIN} rowHeight={PHONE_CARD_ROW} empty={empty}
      card={(card) => <PhoneCard key={card.key} card={card} />} />
  );
}
