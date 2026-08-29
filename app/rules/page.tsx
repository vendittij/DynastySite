import { LEAGUE_DOCS, getDocHtml, docUrl } from '@/lib/docs';

export const revalidate = 3600;
export const metadata = { title: 'Rules' };

export default async function Rules() {
  const docs = await Promise.all(
    LEAGUE_DOCS.map(async (d) => ({
      ...d,
      html: await getDocHtml(d.docId).catch(() => null),
    })),
  );

  return (
    <div className="space-y-8">
      {docs.map((d) => (
        <section key={d.key}>
          <div className="flex items-baseline justify-between">
            <h1 className="section-title">{d.title}</h1>
            <a
              href={docUrl(d.docId)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs uppercase tracking-widest text-sage-400 hover:text-gold-400"
            >
              Source doc →
            </a>
          </div>
          {d.html ? (
            // Sanitized through a strict whitelist in lib/docs.ts before it gets here.
            <div className="card doc-content" dangerouslySetInnerHTML={{ __html: d.html }} />
          ) : (
            <div className="card text-sm text-sage-400">
              Couldn&apos;t load this document right now — use the source link above.
            </div>
          )}
        </section>
      ))}
      <p className="text-xs text-sage-400">
        Mirrored live from the league&apos;s Google Docs — edits there show up here within the hour.
      </p>
    </div>
  );
}
