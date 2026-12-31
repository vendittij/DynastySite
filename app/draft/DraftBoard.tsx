'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import type { BoardModel } from '@/lib/draft-board';

const tint = (c: string) => ({ '--c': c }) as CSSProperties;

/** 12 slot columns x 4 round rows. A card's badge and edge show who holds the pick.
 *  Tapping a card or a column header shows its full text (touch has no hover tooltip). */
export default function DraftBoard({ model }: { model: BoardModel }) {
  const [note, setNote] = useState<string | null>(null);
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
              <button key={s.rosterId} type="button" className="dboard-mgr" title={text} onClick={() => setNote(text)}>
                <span className="dboard-av" style={tint(model.colors[s.rosterId])}>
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
                className={`dboard-card${p.via ? ' is-traded' : ''}`}
                style={tint(model.colors[p.ownerRosterId])}
                title={text}
                onClick={() => setNote(text)}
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
