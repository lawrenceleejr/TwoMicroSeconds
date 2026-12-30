// Titles, labels and anything else too short to be a sentence are set in title
// case. The game's own names for things stay lower case, because half of them
// are keys: they are only dressed up on the way to the screen.
const SMALL = /^(a|an|and|as|at|but|by|for|in|nor|of|on|or|per|the|to|via)$/, UNIT = /^(km|m|cm|s|µs)$/;
const line = (t) => {
  const last = [...t.matchAll(/[\p{L}\p{N}][\p{L}\p{N}’']*/gu)].at(-1)?.index; let first = true;
  return t.replace(/[\p{L}\p{N}][\p{L}\p{N}’']*/gu, (w, at) => { const edge = first || at === last; first = false; return UNIT.test(w) || /[A-Z]/.test(w) || (SMALL.test(w) && !edge) ? w : w[0].toUpperCase() + w.slice(1); });
};
/** `the end of a run` → `The End of a Run`. Tags are left alone. */
export const caps = (t) => String(t ?? '').split(/(<[^>]*>)/).map((q) => (q[0] === '<' ? q : line(q))).join('');
