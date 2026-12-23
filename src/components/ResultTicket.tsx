import { Shuffle } from 'lucide-react';
import type { GiftEntry, User } from '../types';

/** Who gives a "free" gift: picked at random among the numbers still in the draw. */
export interface FreeGiver {
  name: string;
  number: number;
}

export interface Turn {
  current: number;
  total: number;
}

const turnText = (label: string, turn: Turn) =>
  turn.total > 1 ? `${label}, phần ${turn.current}/${turn.total}` : label;

export function ResultTicket({
  gift,
  recipient,
  recipientTurn,
  giverTurn,
  freeGiver,
  rollingGiver,
  onPickAgain,
}: {
  gift: GiftEntry;
  recipient: User;
  recipientTurn: Turn;
  giverTurn: Turn;
  /** Null when nobody else is left in the draw. */
  freeGiver: FreeGiver | null;
  /** The number flashing by while a giver is being picked. */
  rollingGiver: number | null;
  /** Missing when there is nobody else to pick. */
  onPickAgain?: () => void;
}) {
  return (
    <section className="ticket result-ticket pop-in" aria-live="polite">
      <div className={`big-number ${gift.giftNumber > 99 ? 'long' : ''}`}>{gift.giftNumber}</div>
      <div className="who notch">
        <div>
          <p className="role">{turnText('Người nhận quà', recipientTurn)}</p>
          <h2 className="name-hero">{recipient.name}</h2>
        </div>
        {gift.giverType === 'assigned' ? (
          <div className="giver">
            <p className="role">{turnText('Người trao quà', giverTurn)}</p>
            <b>
              {gift.giverName}
              {gift.giverNumber !== null && (
                <>
                  , <span className="whitespace-nowrap">số {gift.giverNumber}</span>
                </>
              )}
            </b>
          </div>
        ) : (
          <div className="giver giver-free">
            <p className="role">{rollingGiver === null ? 'Người trao quà' : 'Đang chọn người trao'}</p>
            {rollingGiver !== null ? (
              <b aria-hidden="true">Số {rollingGiver}</b>
            ) : freeGiver ? (
              <b>
                {freeGiver.name}, <span className="whitespace-nowrap">số {freeGiver.number}</span>
              </b>
            ) : (
              <b>Mời bất kỳ ai lên trao</b>
            )}
            {onPickAgain && (
              <button
                type="button"
                className="btn btn-line mt-3"
                disabled={rollingGiver !== null}
                onClick={onPickAgain}
              >
                <Shuffle />
                Chọn người khác
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
