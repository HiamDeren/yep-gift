import type { GiftEntry, User } from '../types';

/** What the host typed for a "free" gift: a number on the board, or a name. */
export interface FreeGiver {
  name: string;
  number: number | null;
  /** Set when the typed number cannot be used. */
  error?: string;
  /** Said below the field, such as which number leaves the draw. */
  note?: string;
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
  giverInput,
  onGiverInputChange,
  freeGiver,
  onSubmit,
}: {
  gift: GiftEntry;
  recipient: User;
  recipientTurn: Turn;
  giverTurn: Turn;
  giverInput: string;
  onGiverInputChange: (value: string) => void;
  freeGiver: FreeGiver;
  onSubmit: () => void;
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
          <form
            className="giver giver-free"
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            <p className="role">{freeGiver.name ? 'Người trao quà' : 'Trao tự do'}</p>
            <b>
              {freeGiver.name || 'Mời bất kỳ ai lên trao'}
              {freeGiver.number !== null && (
                <>
                  , <span className="whitespace-nowrap">số {freeGiver.number}</span>
                </>
              )}
            </b>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <input
                className="input w-56"
                aria-label="Số của người lên trao"
                value={giverInput}
                onChange={(e) => onGiverInputChange(e.target.value)}
                autoComplete="off"
                aria-invalid={freeGiver.error !== undefined}
                aria-describedby="giver-note"
                placeholder="Số người trao, vd 37"
              />
              <p
                id="giver-note"
                className={`min-w-48 flex-1 font-semibold empty:hidden ${freeGiver.error ? 'text-danger' : ''}`}
              >
                {freeGiver.error ?? freeGiver.note}
              </p>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
