'use client';

import { useState, type CSSProperties } from 'react';
import type { BoardModel, BoardPick } from '@/lib/draft-board';

const color = (c: string) => ({ '--c': c }) as CSSProperties;

/** 12 slot columns x 4 round rows. A card wears its current owner's color; a card
 *  whose color differs from its column's header was traded and carries a "via" tag. */
export default function DraftBoard({ model }: { model: BoardModel }) {
  const [group, setGroup] = useState<BoardPick['group'] | null>(null);
  const [tradedOnly, setTradedOnly] = useState(false);
  const [manager, setManager] = useState<number | null>(null);

  const hit = (p: BoardPick) =>
    (!group || p.group === group) && (!tradedOnly || p.via !== null) && (manager === null || p.ownerRosterId === manager);

  return (
    <div className="space-y-3">
      <div className="dboard-chips" role="group" aria-label="Filter picks">
        <button type="button" className="dboard-chip" aria-pressed={group === 'lot'} onClick={() => setGroup(group === 'lot' ? null : 'lot')}>
          Picks 1–6
        </button>
        <button type="button" className="dboard-chip" aria-pressed={group === 'po'} onClick={() => setGroup(group === 'po' ? null : 'po')}>
          Picks 7–12
        </button>
        <button type="button" className="dboard-chip" aria-pressed={tradedOnly} onClick={() => setTradedOnly(!tradedOnly)}>
          Traded
        </button>
      </div>
      <div className="dboard-chips" role="group" aria-label="Highlight a manager's picks">
        {model.managers.map((m) => (
          <button
            key={m.rosterId}
            type="button"
            className="dboard-chip dboard-chip-mgr"
            style={color(model.colors[m.rosterId])}
            aria-pressed={manager === m.rosterId}
            onClick={() => setManager(manager === m.rosterId ? null : m.rosterId)}
          >
            {m.name} <b>{m.count}</b>
          </button>
        ))}
      </div>

      <div className="card overflow-x-auto">
        <div className="dboard">
          {model.slots.map((s) => (
            <div key={s.rosterId} className="dboard-mgr">
              <span className="dboard-av" style={color(model.colors[s.rosterId])}>{s.owner.slice(0, 2).toUpperCase()}</span>
              <span className="dboard-name" title={s.team}>{s.owner}</span>
              <span className="dboard-rec">{s.record}</span>
            </div>
          ))}
          {model.rows.flat().map((p) => {
            const slot = model.slots[p.slot - 1];
            return (
              <div
                key={p.code}
                className={`dboard-card${p.via ? ' is-traded' : ''}${hit(p) ? '' : ' is-dim'}`}
                style={color(model.colors[p.ownerRosterId])}
                title={`Pick ${p.code}: ${p.ownerUser}${p.via ? ` (from ${p.via})` : ''}`}
              >
                <div className="dboard-top">
                  <span className="dboard-team">{slot.team}</span>
                  <span className="dboard-no">{p.code}</span>
                </div>
                <div className="dboard-owner">{p.ownerUser}</div>
                <div className="dboard-meta">{slot.record} · {slot.mark}</div>
                {p.via && (
                  <div className="dboard-via">
                    <svg viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M1 5h8M6 2l3 3-3 3" />
                    </svg>
                    <i style={{ background: model.colors[p.originalRosterId] }} />
                    <span>via {p.via}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
