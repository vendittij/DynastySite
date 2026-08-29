import { getDocHtml, docUrl, type LeagueDoc } from '@/lib/docs';

/** One mirrored Google Doc, sanitized and themed. Fails soft to a source link. */
export default async function DocSection({ doc }: { doc: LeagueDoc }) {
  const html = await getDocHtml(doc.docId).catch(() => null);
  return (
    <div className="space-y-8">
      <section>
        <div className="flex items-baseline justify-between">
          <h1 className="section-title">{doc.title}</h1>
          <a
            href={docUrl(doc.docId)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs uppercase tracking-widest text-sage-400 hover:text-gold-400"
          >
            Source doc →
          </a>
        </div>
        {html ? (
          // Sanitized through a strict whitelist in lib/docs.ts before it gets here.
          <div className="card doc-content" dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <div className="card text-sm text-sage-400">
            Couldn&apos;t load this document right now — use the source link above.
          </div>
        )}
      </section>
      <p className="text-xs text-sage-400">
        Mirrored live from the league&apos;s Google Doc — edits there show up here within the hour.
      </p>
    </div>
  );
}
