import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  careerStats, seasonSummaries, headToHead, franchiseScorers, allGames,
  type SeasonInput,
} from '@/lib/history';

const fx = (n: string) => JSON.parse(readFileSync(`tests/fixtures/${n}.json`, 'utf8'));
const leagues = fx('leagues'); // newest first: 2026..2022

function seasonInput(season: string, throughWeek: number): SeasonInput {
  const lg = leagues.find((l: any) => l.season === season);
  return {
    season,
    users: fx(`users_${season}`),
    rosters: fx(`rosters_${season}`),
    matchupsByWeek: fx(`matchups_${season}`),
    bracket: fx(`bracket_${season}`),
    playoffWeekStart: lg.settings.playoff_week_start,
    throughWeek,
  };
}

const completed = ['2022', '2023', '2024', '2025'].map((s) => seasonInput(s, 18));

describe('careerStats', () => {
  it('computed regular-season W-L matches Sleeper roster settings for 2025', () => {
    const stats = careerStats([seasonInput('2025', 18)]);
    const rosters = fx('rosters_2025');
    for (const r of rosters) {
      const owner = stats.find((s) => s.userId === r.owner_id)!;
      expect(owner.wins, `wins for ${owner.name}`).toBe(r.settings.wins);
      expect(owner.losses, `losses for ${owner.name}`).toBe(r.settings.losses);
    }
  });

  it('counts championships across all seasons', () => {
    const stats = careerStats(completed);
    const totalTitles = stats.reduce((n, s) => n + s.championships, 0);
    expect(totalTitles).toBe(4); // one champion per completed season
    expect(stats.reduce((n, s) => n + s.runnerUps, 0)).toBe(4);
  });

  it('tracks highest single week per owner', () => {
    const stats = careerStats(completed);
    for (const s of stats) {
      expect(s.highWeek.points).toBeGreaterThan(80);
      expect(s.highWeek.season).toMatch(/^20\d\d$/);
    }
  });

  it('contributes nothing for a season with no completed weeks', () => {
    const stats = careerStats([seasonInput('2026', 0)]);
    for (const s of stats) {
      expect(s.wins + s.losses + s.ties).toBe(0);
      expect(s.seasons).toBe(1);
      // Sleeper pre-seeds the 2026 winners bracket with roster ids before any
      // game is played — that must not count as a playoff appearance.
      expect(s.playoffApps).toBe(0);
    }
  });

  it('keeps the record of an owner who later left the league', () => {
    // Synthetic turnover: in a copy of 2022, roster 1 belongs to a departed owner.
    const old = seasonInput('2022', 18);
    const departedId = 'departed-owner-id';
    const oldOwner = old.rosters.find((r) => r.roster_id === 1)!.owner_id;
    const turnover: typeof old = {
      ...old,
      users: old.users.map((u) =>
        u.user_id === oldOwner ? { ...u, user_id: departedId, display_name: 'Departed' } : u,
      ),
      rosters: old.rosters.map((r) =>
        r.roster_id === 1 ? { ...r, owner_id: departedId } : r,
      ),
    };
    const stats = careerStats([turnover, seasonInput('2025', 18)]);
    expect(stats).toHaveLength(13); // 12 current owners + 1 departed
    const departed = stats.find((s) => s.userId === departedId)!;
    expect(departed.name).toBe('Departed');
    expect(departed.wins + departed.losses + departed.ties).toBeGreaterThan(0);
    expect(departed.seasons).toBe(1);
  });
});

describe('franchiseScorers', () => {
  it('starter points reconcile with counted team points for 2025', () => {
    const season = [seasonInput('2025', 18)];
    const games = allGames(season);
    for (const r of fx('rosters_2025')) {
      const scorerTotal = franchiseScorers(season, r.owner_id)
        .reduce((n, p) => n + p.points, 0);
      const teamTotal = games
        .filter((g) => g.userId === r.owner_id)
        .reduce((n, g) => n + g.points, 0);
      expect(Math.abs(scorerTotal - teamTotal), `owner ${r.owner_id}`).toBeLessThan(0.5);
    }
  });

  it('sorts descending and tracks multi-season spans', () => {
    for (const r of fx('rosters_2025')) {
      const scorers = franchiseScorers(completed, r.owner_id);
      expect(scorers.length).toBeGreaterThan(10);
      for (let i = 1; i < scorers.length; i++) {
        expect(scorers[i - 1].points).toBeGreaterThanOrEqual(scorers[i].points);
      }
      expect(scorers[0].firstSeason <= scorers[0].lastSeason).toBe(true);
    }
  });
});

describe('seasonSummaries', () => {
  it('names a champion for every completed season', () => {
    const sums = seasonSummaries(completed);
    expect(sums).toHaveLength(4);
    for (const s of sums) expect(s.championUserId).toBeTruthy();
  });
});

describe('headToHead', () => {
  it('is symmetric: A beats B iff B loses to A', () => {
    const h2h = headToHead(completed);
    const ids = Object.keys(h2h);
    expect(ids).toHaveLength(12);
    for (const a of ids) {
      for (const b of ids) {
        if (a === b) continue;
        expect(h2h[a][b].w).toBe(h2h[b][a].l);
        expect(h2h[a][b].t).toBe(h2h[b][a].t);
      }
    }
  });
});
