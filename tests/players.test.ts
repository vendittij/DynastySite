import { describe, it, expect } from 'vitest';
import { playerInfo } from '@/lib/players';

describe('playerInfo', () => {
  it('resolves a real player from the committed DB', () => {
    // 4039 is on a league roster; any real id works — it must have a name and position
    const p = playerInfo('4039');
    expect(p.n.length).toBeGreaterThan(2);
    expect(['QB', 'RB', 'WR', 'TE', 'K', 'DEF']).toContain(p.p);
  });
  it('resolves a team defense present in the DB', () => {
    // Sleeper's player DB carries "NYG" as a DEF entry named "New York Giants",
    // not an abbreviation, so we only assert position + a nonempty name here.
    const p = playerInfo('NYG');
    expect(p.p).toBe('DEF');
    expect(p.n.length).toBeGreaterThan(0);
  });
  it('never crashes on unknown ids', () => {
    expect(playerInfo('99999999')).toEqual({ n: 'Unknown Player', p: '?', t: null });
  });
  it('falls back to "<ID> Defense" for a team code absent from the DB', () => {
    expect(playerInfo('OAK')).toEqual({ n: 'OAK Defense', p: 'DEF', t: 'OAK' });
  });
});
