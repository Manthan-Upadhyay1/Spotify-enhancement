import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing';

/**
 * Fractional indexing: each item has a lexicographically sortable string position.
 * Moving an item between A and B only needs ONE write: position = keyBetween(A, B).
 */
export const keyBetween = (a, b) => generateKeyBetween(a ?? null, b ?? null);
export const nKeysBetween = (a, b, n) => generateNKeysBetween(a ?? null, b ?? null, n);

/** Get a key that goes after the current last position of a sorted collection. */
export async function nextPositions(Model, filter, n = 1) {
  const last = await Model.findOne(filter).sort({ position: -1 }).select('position').lean();
  return nKeysBetween(last?.position ?? null, null, n);
}
