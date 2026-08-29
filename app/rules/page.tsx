import { LEAGUE_DOCS, getDocSections, docUrl } from '@/lib/docs';

export const revalidate = 3600;
export const metadata = { title: 'Rules' };

export default async function Rules() {
  const doc = LEAGUE_DOCS.find((d) => d.key === 'rules')!;
  const sections = await getDocSections(doc).catch(() => null);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h1 className="section-title">League Rules</h1>
        <a
          href={docUrl(doc.docId)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs uppercase tracking-widest text-sage-400 hover:text-gold-400"
        >
          Source doc →
        </a>
      </div>
      {sections ? (
        <div className="grid gap-4 md:grid-cols-2">
          {sections.map((s, i) => (
            <section key={i} className="card">
              {s.heading && <h2 className="section-title">{s.heading}</h2>}
              {/* Sanitized through a strict whitelist in lib/docs.ts before it gets here. */}
              <div className="doc-content" dangerouslySetInnerHTML={{ __html: s.html }} />
            </section>
          ))}
        </div>
      ) : (
        <div className="card text-sm text-sage-400">
          Couldn&apos;t load the rules right now — use the source link above.
        </div>
      )}
      <p className="text-xs text-sage-400">
        Mirrored live from the league&apos;s Google Doc — edits there show up here within the hour.
      </p>
    </div>
  );
}
