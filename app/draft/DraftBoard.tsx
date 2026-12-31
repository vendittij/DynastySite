import type { CSSProperties } from 'react';
import type { BoardModel } from '@/lib/draft-board';

const tint = (c: string) => ({ '--c': c }) as CSSProperties;

/** 12 slot columns x 4 round rows. A card's badge and edge show who holds the pick. */
export default function DraftBoard({ model }: { model: BoardModel }) {
  const counts = new Map(model.managers.map((m) => [m.rosterId, m.count]));

  return (
    <div className="card overflow-x-auto">
      <div className="dboard">
        {model.slots.map((s) => (
          <div key={s.rosterId} className="dboard-mgr">
            <span
              className="dboard-av"
              style={tint(model.colors[s.rosterId])}
              title={`${s.team}: ${counts.get(s.rosterId) ?? 0} picks`}
            >
              {s.owner.slice(0, 2).toUpperCase()}
            </span>
            <span className="dboard-name" title={s.team}>{s.owner}</span>
            <span className="dboard-rec">{s.record}</span>
          </div>
        ))}
        {model.rows.flat().map((p) => {
          const slot = model.slots[p.slot - 1];
          return (
            <div
              key={p.code}
              className={`dboard-card${p.via ? ' is-traded' : ''}`}
              style={tint(model.colors[p.ownerRosterId])}
              title={`Pick ${p.code}: ${p.ownerUser}${p.via ? ` (from ${p.via})` : ''}`}
            >
              <div className="dboard-top">
                <span className="dboard-badge">{p.ownerUser.slice(0, 2).toUpperCase()}</span>
                {p.code}
              </div>
              <div className="dboard-owner">{p.ownerUser}</div>
              <div className="dboard-meta">{slot.record} · {slot.mark}</div>
              {p.via && (
                <div className="dboard-via">
                  <svg viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M1 5h8M6 2l3 3-3 3" />
                  </svg>
                  <span>via {p.via}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
