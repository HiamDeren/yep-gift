import type { User } from '../types';

/*
 * The motion of one spin. The winner is already picked; this only works out how the light on the
 * board and the big rolling number get there, both slowing down to stop on the winner together.
 */

/** Milliseconds until the light stops. */
export const SPIN_TIME = 3400;
/** Faster than this, in numbers per millisecond, the big number is only a flicker. */
const REEL_SPEED = 12 / 1000;

export interface SpinPath {
  /** Whose square is lit at this step. */
  personAt: (step: number) => User;
  /** Steps the light has made on the board. */
  boardAt: (time: number) => number;
  /** Place of the big number's reel: 4.5 is halfway between its numbers 4 and 5. */
  reelAt: (time: number) => number;
  /** The number on the reel at a whole place. */
  reelLabel: (place: number) => string;
  /** Place where the reel stops. */
  reelEnd: number;
}

export function planSpin(people: User[], winner: User): SpinPath {
  const order = [...people].sort((a, b) => a.rowNumber - b.rowNumber);
  const end = order.findIndex((u) => u.id === winner.id);
  // Fewer steps when few people are left, so that the same squares do not flash.
  const steps = Math.min(40, Math.max(12, order.length * 3)) + Math.floor(Math.random() * 9);

  const personAt = (step: number) => {
    const i = (end - steps + step) % order.length;
    return order[i < 0 ? i + order.length : i];
  };
  const boardAt = (time: number) => steps * (1 - (1 - time / SPIN_TIME) ** 3);

  // The reel rolls at its top speed until the light has slowed down to it, then they move as one.
  const joinTime = Math.max(
    0,
    SPIN_TIME * (1 - Math.sqrt((REEL_SPEED * SPIN_TIME) / (3 * steps)))
  );
  const joinPlace = boardAt(joinTime);
  const reelAt = (time: number) =>
    time >= joinTime ? boardAt(time) : joinPlace - REEL_SPEED * (joinTime - time);
  const reelLabel = (place: number) => {
    const time = joinTime - (joinPlace - place) / REEL_SPEED;
    if (time <= 0) return '?';
    const step = place >= joinPlace ? place : Math.round(boardAt(time));
    return String(personAt(step).rowNumber);
  };

  return { personAt, boardAt, reelAt, reelLabel, reelEnd: steps };
}
