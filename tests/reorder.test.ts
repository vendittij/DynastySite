import { describe, it, expect } from 'vitest';
import { priorOrder, nearestIndex } from '@/lib/reorder';

describe('priorOrder', () => {
  it('returns the stored order when the same items now sit in a new order', () => {
    expect(priorOrder(['b', 'a', 'c'], ['a', 'b', 'c'])).toEqual(['a', 'b', 'c']);
  });

  it('returns null on a first visit (nothing stored)', () => {
    expect(priorOrder(['a', 'b'], null)).toBeNull();
  });

  it('returns null when the order is unchanged', () => {
    expect(priorOrder(['a', 'b', 'c'], ['a', 'b', 'c'])).toBeNull();
  });

  it('returns null when membership changed — there is no old position to slide from', () => {
    expect(priorOrder(['a', 'b', 'd'], ['b', 'a', 'c'])).toBeNull();
    expect(priorOrder(['a', 'b'], ['b', 'a', 'c'])).toBeNull();
  });

  it('ignores a malformed stored value', () => {
    expect(priorOrder(['a', 'b'], ['b', 'b'])).toBeNull();
  });
});

describe('nearestIndex', () => {
  // 5 points spread over x = 4..104 (pad 4, inner width 100): 4, 29, 54, 79, 104.
  it('snaps to the closest point', () => {
    expect(nearestIndex(30, 5, 4, 100)).toBe(1);
    expect(nearestIndex(70, 5, 4, 100)).toBe(3);
  });

  it('clamps outside the plot', () => {
    expect(nearestIndex(-20, 5, 4, 100)).toBe(0);
    expect(nearestIndex(500, 5, 4, 100)).toBe(4);
  });
});
