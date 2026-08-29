import { LEAGUE_DOCS, getDocSections, docUrl } from '@/lib/docs';

export const revalidate = 300;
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
        // CSS columns instead of grid: cards flow to natural height with no
        // row-alignment gaps (masonry-style).
        <div className="gap-4 md:columns-2">
          {sections.map((s, i) => (
            <section key={i} className="card mb-4 break-inside-avoid">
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
    </div>
  );
}
