import sanitizeHtml from 'sanitize-html';
import { cachedCall } from '@/lib/data';

export interface LeagueDoc {
  key: string;
  title: string;
  docId: string;
  /** Drop <table> blocks entirely (e.g. the rules doc's dues-paid roster). */
  stripTables?: boolean;
}

/** The league's living documents, maintained by the co-commissioner in Google Docs. */
export const LEAGUE_DOCS: LeagueDoc[] = [
  {
    key: 'rules',
    title: 'League Rules',
    docId: '1cqWFml2VGACcsPGSiw-LU2WZK7yV1mf_dnnJ8pqRMsE',
    stripTables: true,
  },
  { key: 'punishments', title: 'The Punishment Menu', docId: '1E2wwJ8q-10YZihdc_jKTw5N3DTl4fz3JEfzxwkkciPo' },
];

export const docUrl = (docId: string) => `https://docs.google.com/document/d/${docId}/edit`;

const textOf = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();

/**
 * Google Docs' HTML export carries no semantic <strong>/<em> — formatting lives in
 * a <style> block of generated classes. Recover bold/italic/underline from those
 * classes, then strip everything down to a safe, theme-stylable whitelist.
 * Exported for tests; pages should use getDocHtml.
 */
export function sanitizeDoc(raw: string, opts: { stripTables?: boolean } = {}): string {
  const styleBlock = raw.match(/<style[^>]*>([\s\S]*?)<\/style>/i)?.[1] ?? '';
  const bold = new Set<string>();
  const italic = new Set<string>();
  const underline = new Set<string>();
  for (const m of styleBlock.matchAll(/\.([\w-]+)\{([^}]*)\}/g)) {
    if (/font-weight:\s*700/.test(m[2])) bold.add(m[1]);
    if (/font-style:\s*italic/.test(m[2])) italic.add(m[1]);
    if (/text-decoration:\s*underline/.test(m[2])) underline.add(m[1]);
  }
  let body = raw.replace(/^[\s\S]*?<body[^>]*>/i, '').replace(/<\/body>[\s\S]*$/i, '');
  if (opts.stripTables) {
    // Google scatters empty paragraphs; drop them first so a table's lead-in
    // paragraph sits directly against its table for the pass below.
    body = body.replace(/<p[^>]*>(?:<span[^>]*>(?:&nbsp;|\s)*<\/span>|&nbsp;|\s)*<\/p>/gi, '');
    // A short paragraph directly before a table is its lead-in (e.g. "Dues
    // Received"); stripping the table alone strands it as a dangling heading.
    body = body.replace(/<p[^>]*>(?:(?!<\/?p[\s>])[\s\S]){0,400}?<\/p>(?=\s*<table)/gi, (m) =>
      textOf(m).length <= 40 ? '' : m,
    );
    body = body.replace(/<table[\s\S]*?<\/table>/gi, '');
  }

  const clean = sanitizeHtml(body, {
    allowedTags: [
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr',
      'ul', 'ol', 'li', 'b', 'strong', 'i', 'em', 'u', 's', 'a',
      'table', 'thead', 'tbody', 'tr', 'td', 'th', 'img', 'span', 'sup', 'sub',
    ],
    allowedAttributes: {
      a: ['href'],
      img: ['src', 'alt'],
      td: ['colspan', 'rowspan'],
      th: ['colspan', 'rowspan'],
    },
    allowedSchemes: ['https', 'http', 'mailto'],
    transformTags: {
      span: (tagName, attribs) => {
        const classes = (attribs.class ?? '').split(/\s+/);
        // One tag per span: strongest formatting wins (combos are rare in these docs).
        if (classes.some((c) => bold.has(c))) return { tagName: 'strong', attribs: {} };
        if (classes.some((c) => italic.has(c))) return { tagName: 'em', attribs: {} };
        if (classes.some((c) => underline.has(c))) return { tagName: 'u', attribs: {} };
        return { tagName: 'span', attribs: {} };
      },
      a: (tagName, attribs) => {
        // Google wraps outbound links in its redirector — unwrap to the real URL.
        const href = attribs.href ?? '';
        const m = href.startsWith('https://www.google.com/url') && href.match(/[?&]q=([^&]+)/);
        return { tagName: 'a', attribs: { href: m ? decodeURIComponent(m[1]) : href } };
      },
    },
  });
  // Drop paragraphs that sanitized down to nothing — Google exports lots of them.
  const trimmed = clean.replace(/<p>(?:<(?:span|strong|em|u)><\/(?:span|strong|em|u)>|&nbsp;|\s)*<\/p>/g, '');
  // This doc is mirrored to the public, unauthenticated /rules page, but it also
  // carries the commissioner's payment contact info (Zelle phone, Venmo handle).
  // Mask those two shapes in the mirror; the linked "Source doc →" is still the
  // place to get the real details.
  return maskContactInfo(trimmed);
}

/**
 * Mask payment contact PII before it reaches the public mirror. Conservative by
 * design: only the two known-sensitive shapes are touched — a US-style phone
 * number, and an @handle directly following "Venmo". Emails, years, scores, and
 * @mentions elsewhere are left alone.
 */
export function maskContactInfo(text: string): string {
  return text
    // US-style phone number, e.g. "(518) 256-8228" or "518-256-8228".
    .replace(/(?<!\w)(\(?\d{3}\)?[\s.\-]?\d{3}[\s.\-]?\d{4})\b/g, '•••-•••-••••')
    // Venmo handle: only the @word right after "Venmo" (optional colon/space).
    .replace(/(Venmo\s*:?\s*)@[\w.\-]+/gi, '$1@••••••');
}

export interface DocSection {
  heading: string | null;
  html: string;
}

/**
 * Split sanitized doc HTML into sections. The rules doc marks sections with
 * short standalone paragraphs ending in a colon ("Scoring:", "Trades:", ...) —
 * not headings — so split on that shape. A short leading chunk (the doc's own
 * title) and empty-bodied sections are dropped.
 */
export function splitSections(html: string): DocSection[] {
  const label = /<p>(?:<(?:span|strong)>)?([^<:]{1,40}):\s*(?:<\/(?:span|strong)>)?<\/p>/g;
  const sections: DocSection[] = [];
  let heading: string | null = null;
  let start = 0;
  for (const m of html.matchAll(label)) {
    sections.push({ heading, html: html.slice(start, m.index) });
    heading = m[1].trim();
    start = (m.index ?? 0) + m[0].length;
  }
  sections.push({ heading, html: html.slice(start) });
  return sections.filter((s, i) => {
    const text = textOf(s.html);
    if (i === 0 && s.heading === null) return text.length > 100; // the doc's own title
    return text.length > 0;
  });
}

/**
 * How stale a mirrored doc may be, in seconds. Kept short — the commish expects
 * his edits to show up promptly, the export is ~25KB, and this is the ONLY doc
 * cache layer with a real TTL (the raw fetch below is uncached so freshness
 * doesn't compound across layers; only the page's own revalidate adds to it).
 */
const DOC_REVALIDATE = 300;

/** Sanitized HTML for one doc, cached briefly (see DOC_REVALIDATE). */
export async function getDocHtml(doc: LeagueDoc): Promise<string> {
  return cachedCall(
    async () => {
      const res = await fetch(`https://docs.google.com/document/d/${doc.docId}/export?format=html`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Google Doc export ${res.status}: ${doc.docId}`);
      return sanitizeDoc(await res.text(), { stripTables: doc.stripTables });
    },
    ['google-doc', doc.docId, doc.stripTables ? 'no-tables' : 'full', `r${DOC_REVALIDATE}`],
    DOC_REVALIDATE,
  );
}

/** Sectioned view of a doc (see splitSections). */
export async function getDocSections(doc: LeagueDoc): Promise<DocSection[]> {
  return splitSections(await getDocHtml(doc));
}
