import { describe, it, expect } from 'vitest';
import { combinePoints, round2, isTeamDefense } from '@/lib/util';

describe('combinePoints', () => {
  it('combines whole and hundredths', () => {
    expect(combinePoints(2490, 47)).toBe(2490.47);
  });
  it('defaults missing parts to 0', () => {
    expect(combinePoints(undefined, undefined)).toBe(0);
    expect(combinePoints(100, undefined)).toBe(100);
  });
});

describe('round2', () => {
  it('rounds to 2 decimals', () => {
    expect(round2(1.005 + 2.005)).toBe(3.01);
  });
});

describe('isTeamDefense', () => {
  it('detects team abbreviations', () => {
    expect(isTeamDefense('NYG')).toBe(true);
    expect(isTeamDefense('KC')).toBe(true);
    expect(isTeamDefense('4039')).toBe(false);
  });
});
