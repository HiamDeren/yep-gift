import type { GiftEntry, User } from '../types';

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
  customGiver,
  onCustomGiverChange,
}: {
  gift: GiftEntry;
  recipient: User;
  recipientTurn: Turn;
  giverTurn: Turn;
  customGiver: string;
  onCustomGiverChange: (name: string) => void;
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
            <p className="role">Trao tự do</p>
            <b>Mời bất kỳ ai lên trao</b>
            <input
              className="input mt-3"
              value={customGiver}
              onChange={(e) => onCustomGiverChange(e.target.value)}
              aria-label="Tên người lên trao"
              placeholder="Tên người lên trao"
            />
          </div>
        )}
      </div>
    </section>
  );
}
