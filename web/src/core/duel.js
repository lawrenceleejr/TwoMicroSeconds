// The rules of a race, with nothing in here that needs a phone.
import { S } from './atmos.js';
import { compose } from '../world/score.js';

export const LETTERS = 'BCDFGHJKLMPQRSTWXZ'; // no vowels, so no words; nothing that looks like a digit
export const newCode = (r = Math.random) => Array.from({ length: 4 }, () => LETTERS[Math.floor(r() * LETTERS.length)]).join('');
export const cleanCode = (t) => [...String(t ?? '').toUpperCase()].filter((c) => LETTERS.includes(c)).slice(0, 4).join('');

/** Two phones only race if they would build the same sky. */
export const skyprint = () => { let h = 7; for (const c of JSON.stringify(compose(1, 1))) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return h; };

/** 1: a won. -1: b won. 0: dead heat. Deeper wins; if both make LZ, whoever
 *  got there in fewer seconds of falling, so a slow phone costs nobody the race. */
export function verdict(a, b) {
  if (a.lz && b.lz) return Math.abs(a.t - b.t) < 0.005 ? 0 : a.t < b.t ? 1 : -1;
  if (a.lz !== b.lz) return a.lz ? 1 : -1;
  return Math.abs(a.s - b.s) < 0.5 ? 0 : a.s > b.s ? 1 : -1;
}

/** What the other phone says is only ever numbers, and only sensible ones. */
const num = (v, lo, hi) => (Number.isFinite(v) ? Math.min(Math.max(v, lo), hi) : lo);
export const readState = (m) => ({ s: num(m.s, 0, S.LZ + 20), x: num(m.x, -30, 30), r: num(m.r, 0, 2000), t: num(m.t, 0, 1e4), e: m.e === 1 || m.e === 2 ? m.e : 0 });
