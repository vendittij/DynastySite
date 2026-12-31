'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import type { BoardModel } from '@/lib/draft-board';

const tint = (c: string) => ({ '--c': c }) as CSSProperties;

/** 12 slot columns x 4 round rows. A card's badge and edge show who holds the pick.
 *  Tap a team (column header or any card) to highlight the picks it holds; tap again to clear.
 *  The note shows the full text, since touch has no hover tooltip. */
export default function DraftBoard({ model }: { model: BoardModel }) {
  const [note, setNote] = useState<string | null>(null);
  const [team, setTeam] = useState<number | null>(null);
  const pick = (id: number, text: string) => {
    setTeam(team === id ? null : id);
    setNote(text);
  };
  const counts = new Map(model.managers.map((m) => [m.rosterId, m.count]));

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 3500);
    return () => clearTimeout(t);
  }, [note]);

  return (
    <>
      <div className="card overflow-x-auto scroll-turf">
        <div className="dboard">
          {model.slots.map((s) => {
            const text = `${s.owner} · ${s.team} · ${s.record} · ${counts.get(s.rosterId) ?? 0} picks`;
            return (
              <button key={s.rosterId} type="button" className="dboard-mgr" aria-pressed={team === s.rosterId} style={tint(model.colors[s.rosterId])} title={text} onClick={() => pick(s.rosterId, text)}>
                <span className="dboard-av">
                  {s.owner.slice(0, 2).toUpperCase()}
                </span>
                <span className="dboard-name">{s.owner}</span>
                <span className="dboard-rec">{s.record}</span>
              </button>
            );
          })}
          {model.rows.flat().map((p) => {
            const slot = model.slots[p.slot - 1];
            const text = `Pick ${p.code}: ${p.ownerUser}${p.via ? ` (from ${p.via})` : ''}`;
            return (
              <button
                key={p.code}
                type="button"
                className={`dboard-card${p.via ? ' is-traded' : ''}${team !== null && p.ownerRosterId !== team ? ' is-dim' : ''}`}
                style={tint(model.colors[p.ownerRosterId])}
                title={text}
                onClick={() => pick(p.ownerRosterId, text)}
              >
                <span className="dboard-top">
                  <span className="dboard-badge">{p.ownerUser.slice(0, 2).toUpperCase()}</span>
                  {p.code}
                </span>
                <span className="dboard-owner">{p.ownerUser}</span>
                <span className="dboard-meta">{slot.record} · {slot.mark}</span>
                {p.via && (
                  <span className="dboard-via">
                    <svg viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M1 5h8M6 2l3 3-3 3" />
                    </svg>
                    <span>via {p.via}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      {note && <p className="dboard-note" role="status">{note}</p>}
    </>
  );
}
