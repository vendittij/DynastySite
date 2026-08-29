import sanitizeHtml from 'sanitize-html';
import { cachedCall } from '@/lib/data';
import { REVAL } from '@/lib/sleeper/client';

export interface LeagueDoc {
  key: string;
  title: string;
  docId: string;
}

/** The league's living documents, maintained by the co-commissioner in Google Docs. */
export const LEAGUE_DOCS: LeagueDoc[] = [
  { key: 'rules', title: 'League Rules', docId: '1cqWFml2VGACcsPGSiw-LU2WZK7yV1mf_dnnJ8pqRMsE' },
  { key: 'punishments', title: 'The Punishment Menu', docId: '1E2wwJ8q-10YZihdc_jKTw5N3DTl4fz3JEfzxwkkciPo' },
];

export const docUrl = (docId: string) => `https://docs.google.com/document/d/${docId}/edit`;

/**
 * Google Docs' HTML export carries no semantic <strong>/<em> — formatting lives in
 * a <style> block of generated classes. Recover bold/italic/underline from those
 * classes, then strip everything down to a safe, theme-stylable whitelist.
 * Exported for tests; pages should use getDocHtml.
 */
export function sanitizeDoc(raw: string): string {
  const styleBlock = raw.match(/<style[^>]*>([\s\S]*?)<\/style>/i)?.[1] ?? '';
  const bold = new Set<string>();
  const italic = new Set<string>();
  const underline = new Set<string>();
  for (const m of styleBlock.matchAll(/\.([\w-]+)\{([^}]*)\}/g)) {
    if (/font-weight:\s*700/.test(m[2])) bold.add(m[1]);
    if (/font-style:\s*italic/.test(m[2])) italic.add(m[1]);
    if (/text-decoration:\s*underline/.test(m[2])) underline.add(m[1]);
  }
  const body = raw.replace(/^[\s\S]*?<body[^>]*>/i, '').replace(/<\/body>[\s\S]*$/i, '');

  return sanitizeHtml(body, {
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
}

/** Sanitized HTML for one doc, cached so Google is hit at most hourly. */
export async function getDocHtml(docId: string): Promise<string> {
  return cachedCall(
    async () => {
      const res = await fetch(`https://docs.google.com/document/d/${docId}/export?format=html`, {
        next: { revalidate: REVAL.state },
      });
      if (!res.ok) throw new Error(`Google Doc export ${res.status}: ${docId}`);
      return sanitizeDoc(await res.text());
    },
    ['google-doc', docId],
    REVAL.state,
  );
}
