import { Shuffle } from 'lucide-react';
import type { GiftEntry, User } from '../types';
import type { FreeGiver } from '../utils/draw';

export function ResultTicket({
  gift,
  recipient,
  giftOrder,
  giver,
  giverTurn,
  freeGiver,
  rollingGiver,
  onPickAgain,
}: {
  gift: GiftEntry;
  recipient: User;
  /** 1 for this person's first gift, 2 for the second, and so on. */
  giftOrder: number;
  /** The set giver, when they are on the list. */
  giver?: User;
  /** Which of the set giver's gifts this is. */
  giverTurn: { current: number; total: number };
  /** Null when there is nobody to pick. */
  freeGiver: FreeGiver | null;
  /** The number flashing by while a giver is being picked. */
  rollingGiver: number | null;
  /** Missing when there is nobody else to pick. */
  onPickAgain?: () => void;
}) {
  return (
    <section className="ticket result-ticket pop-in" aria-live="polite">
      <div className={`big-number ${recipient.rowNumber > 99 ? 'long' : ''}`}>
        {recipient.rowNumber}
      </div>
      <div className="who notch">
        <div>
          <p className="role">
            Người nhận quà{giftOrder > 1 && `, phần thứ ${giftOrder}`}
          </p>
          <h2 className={`name-hero ${recipient.name.length > 22 ? 'long' : ''}`}>{recipient.name}</h2>
          <p className="gift-no">Quà số {gift.giftNumber}</p>
        </div>
        {gift.giverType === 'assigned' ? (
          <div className="giver">
            <p className="role">
              Người trao quà
              {giverTurn.total > 1 && `, phần ${giverTurn.current}/${giverTurn.total}`}
            </p>
            <b>
              {gift.giverName}
              {giver && (
                <>
                  , <span className="whitespace-nowrap">số {giver.rowNumber}</span>
                </>
              )}
            </b>
          </div>
        ) : (
          <div className="giver giver-free">
            <div className="giver-head">
              <p className="role">
                {rollingGiver === null ? 'Người trao quà' : 'Đang chọn người trao'}
              </p>
              {onPickAgain && (
                <button
                  type="button"
                  className="btn btn-line"
                  disabled={rollingGiver !== null}
                  onClick={onPickAgain}
                >
                  <Shuffle />
                  Chọn người khác
                </button>
              )}
            </div>
            {rollingGiver !== null ? (
              <b aria-hidden="true">Số {rollingGiver}</b>
            ) : freeGiver ? (
              <b>
                {freeGiver.name}, <span className="whitespace-nowrap">số {freeGiver.number}</span>
              </b>
            ) : (
              <b>Mời bất kỳ ai lên trao</b>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
