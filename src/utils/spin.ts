import type { User } from '../types';

/*
 * The motion of one spin. The winner is already picked; this only works out which numbers flash by
 * on the way there. The light on the board and the big rolling number share it, so they always
 * show the same person.
 */

/** Numbers per millisecond before slowing down. Any faster and the big number only flickers. */
const TOP_SPEED = 14 / 1000;
/** Numbers shown in one spin, the last being the winner, and how many of them slow down. */
const STEPS = 30;
const SLOW_STEPS = 9;

const CRUISE_TIME = (STEPS - SLOW_STEPS) / TOP_SPEED;
const SLOW_TIME = (3 * SLOW_STEPS) / TOP_SPEED;
/** Milliseconds until the spin stops. */
export const SPIN_TIME = CRUISE_TIME + SLOW_TIME;

/** A number seen in the last few steps does not come back, when enough people are left. */
const NO_REPEAT = 12;

/** The people shown at steps 1, 2, 3… in random order, ending on the winner. */
export function randomPath(people: User[], winner: User): User[] {
  const path = [winner];
  while (path.length < STEPS) {
    const recent = path.slice(0, Math.min(NO_REPEAT, people.length - 1));
    const options = people.filter((u) => !recent.includes(u));
    path.unshift(options[Math.floor(Math.random() * options.length)]);
  }
  return path;
}

/** Steps made so far; 4.5 is halfway between the fourth and the fifth number. */
export function spinPosition(time: number): number {
  if (time <= CRUISE_TIME) return time * TOP_SPEED;
  const left = Math.max(0, 1 - (time - CRUISE_TIME) / SLOW_TIME);
  return STEPS - SLOW_STEPS * left ** 3;
}
