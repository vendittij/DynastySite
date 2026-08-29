import raw from '@/data/players.json';
import { isTeamDefense } from '@/lib/util';

export interface PlayerInfo {
  n: string; // name
  p: string; // position
  t: string | null; // NFL team
}

const players = raw as Record<string, PlayerInfo>;

export function playerInfo(id: string): PlayerInfo {
  const hit = players[id];
  if (hit) return hit;
  if (isTeamDefense(id)) return { n: `${id} Defense`, p: 'DEF', t: id };
  return { n: 'Unknown Player', p: '?', t: null };
}
